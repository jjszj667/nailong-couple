import "server-only";
import { ALBUM_PAGE_SIZE, albumBoundary, albumPage, readAlbumCursor, type AlbumSource } from "@/lib/album-page";
import { isMissingReportSchemaError } from "@/lib/report-tags";

import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireUser } from "@/lib/auth";
import { needsCheckinSettlement } from "@/lib/checkin-rules";
import { dateInShanghai, resolvePartnerProfile } from "@/lib/life";
import { getCoupleContext, signStorageUrls } from "@/lib/couple-context";
import { getPublicImageUrl } from "@/lib/utils";
import type {
  Announcement,
  Checkin,
  CheckinDailyResult,
  CheckinSettlementState,
  CoupleReport,
  DailyNote,
  MemoryPhoto,
  Mood,
  MoodResponse,
  Order,
  OrderEvent,
  OrderMysteryDetails,
  Product,
  ProductMysteryDetails,
  Profile,
  RelationshipSettings,
  SystemSetting,
  WalletBalance,
  WalletTransaction,
  Wish,
  WishAdminMeta,
} from "@/types/database";

export function calculateStreak(
  checkins: Pick<Checkin, "checkin_date" | "type" | "checkin_kind">[],
  today: string,
) {
  const counts = new Map<string, Set<string>>();
  for (const item of checkins) {
    if (item.checkin_kind === "makeup") continue;
    const set = counts.get(item.checkin_date) ?? new Set<string>();
    set.add(item.type);
    counts.set(item.checkin_date, set);
  }
  let cursor = new Date(`${today}T12:00:00+08:00`);
  let streak = 0;
  while (counts.get(cursor.toISOString().slice(0, 10))?.size === 2) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return streak;
}

async function signCheckinImages(checkins: Checkin[]) {
  const urls = await signStorageUrls("checkin-images", checkins.map((item) => item.image_url));
  return checkins.map((item) => ({
    ...item,
    signed_url: urls.get(item.image_url) ?? null,
  }));
}

async function settleOverview() {
  const { profile } = await requireUser();
  const supabase = await createClient();
  if (profile.role !== "admin") {
    const settlement = await supabase.rpc("settle_my_checkin_days");
    if (settlement.error) throw new Error(`签到结算失败：${settlement.error.message}`);
  }
  return { profile, supabase };
}

export async function getUserOverview(session = settleOverview()) {
  const { profile, supabase } = await session;
  const today = dateInShanghai();
  const monthStart = `${today.slice(0, 7)}-01`;
  const historyStart = new Date(
    new Date(`${today}T12:00:00+08:00`).getTime() - 400 * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  const todayStartUtc = new Date(`${today}T00:00:00+08:00`).toISOString();
  const tomorrowStartUtc = new Date(
    new Date(`${today}T00:00:00+08:00`).getTime() + 86_400_000,
  ).toISOString();

  const [
    walletRes,
    checkinsRes,
    productsRes,
    announcementRes,
    transactionsRes,
    todayTransactionsRes,
    ordersRes,
  ] = await Promise.all([
    supabase
      .from("wallet_balances")
      .select("*")
      .eq("user_id", profile.id)
      .single(),
    supabase
      .from("checkins")
      .select("*")
      .eq("user_id", profile.id)
      .gte("checkin_date", historyStart)
      .order("checkin_date", { ascending: false }),
    supabase
      .from("products")
      .select("*")
      .eq("is_featured", true)
      .eq("is_hidden", false)
      .neq("status", "inactive")
      .order("price")
      .limit(4),
    supabase
      .from("announcements")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("wallet_transactions")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("wallet_transactions")
      .select("*")
      .eq("user_id", profile.id)
      .gte("created_at", todayStartUtc)
      .lt("created_at", tomorrowStartUtc)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("orders")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  const wallet = walletRes.data as WalletBalance | null;
  const checkins = (checkinsRes.data ?? []) as Checkin[];
  const todayItems = checkins.filter((item) => item.checkin_date === today);
  const monthItems = checkins.filter((item) => item.checkin_date >= monthStart);
  const normalMonthItems = monthItems.filter(
    (item) => item.checkin_kind !== "makeup",
  );
  const todayIncome = ((todayTransactionsRes.data ?? []) as WalletTransaction[])
    .filter((item) => item.direction === "income")
    .reduce((sum, item) => sum + item.amount, 0);

  return {
    profile,
    wallet,
    today,
    lunchDone: todayItems.some((item) => item.type === "lunch"),
    dinnerDone: todayItems.some((item) => item.type === "dinner"),
    todayCheckins: todayItems,
    checkins,
    todayIncome,
    streak: calculateStreak(checkins, today),
    monthCompleteDays: new Set(
      normalMonthItems
        .map((item) => item.checkin_date)
        .filter(
          (date) =>
            normalMonthItems.filter((item) => item.checkin_date === date)
              .length === 2,
        ),
    ).size,
    products: (productsRes.data ?? []) as Product[],
    announcement: announcementRes.data as Announcement | null,
    transactions: (transactionsRes.data ?? []) as WalletTransaction[],
    orders: (ordersRes.data ?? []) as Order[],
  };
}

export async function getCheckinPageData() {
  const { profile } = await requireUser();
  const supabase = await createClient();
  const today = dateInShanghai();
  const todayStartUtc = new Date(`${today}T00:00:00+08:00`).toISOString();
  const tomorrowStartUtc = new Date(
    new Date(`${today}T00:00:00+08:00`).getTime() + 86_400_000,
  ).toISOString();
  const readState = () => supabase.from("checkin_settlement_state")
    .select("next_date,consecutive_missed").eq("user_id", profile.id).maybeSingle();

  // Settle before reading balances so the page never needs a second dashboard fetch.
  async function readSettlement() {
    let state = await readState();
    if (state.error) throw new Error("无法读取签到结算记录。请稍后重试。");
    if (profile.role !== "admin" && needsCheckinSettlement(state.data?.next_date)) {
      const result = await supabase.rpc("settle_my_checkin_days");
      if (result.error) throw new Error(`签到结算失败：${result.error.message}`);
      state = await readState();
    }
    const [wallet, income, days] = await Promise.all([
      supabase.from("wallet_balances").select("available_balance").eq("user_id", profile.id).single(),
      supabase.from("wallet_transactions").select("amount").eq("user_id", profile.id)
        .eq("direction", "income").gte("created_at", todayStartUtc).lt("created_at", tomorrowStartUtc),
      supabase.from("checkin_daily_results").select("checkin_date,status,consecutive_missed,planned_deduction,actual_deduction").eq("user_id", profile.id)
        .order("checkin_date", { ascending: false }).limit(30),
    ]);
    if (state.error || days.error || wallet.error || income.error) {
      throw new Error("无法读取签到结算记录。请稍后重试。");
    }
    return {
      wallet: wallet.data,
      todayIncome: (income.data ?? []).reduce((sum, row) => sum + row.amount, 0),
      dailyResults: (days.data ?? []) as Omit<CheckinDailyResult, "user_id" | "settled_at">[],
      settlementState: state.data as Pick<CheckinSettlementState, "next_date" | "consecutive_missed"> | null,
    };
  }

  // Two meals per day, covering today plus the 30 most recent settlement days.
  const [records, settings, settlement, placesRes] = await Promise.all([
    supabase.from("checkins").select("id,checkin_date,type,checkin_kind,reward_amount")
      .eq("user_id", profile.id).lte("checkin_date", today)
      .order("checkin_date", { ascending: false }).order("type").limit(62),
    supabase.from("system_settings").select("key,value")
      .in("key", ["lunch_reward", "dinner_reward", "daily_complete_reward"]),
    readSettlement(),
    supabase.from("places").select("place_name,title,place_type")
      .is("deleted_at", null).order("visit_date", { ascending: false }).limit(30),
  ]);
  if (records.error || settings.error) throw new Error("无法读取签到信息。请稍后重试。");
  const checkins = (records.data ?? []) as Pick<Checkin, "id" | "checkin_date" | "type" | "checkin_kind" | "reward_amount">[];
  const foodPlaces = ((placesRes.data ?? []) as Array<{ place_name: string; title: string; place_type: string }>)
    .filter((p) => ["food", "restaurant", "cafe", "date", "other"].includes(p.place_type))
    .map((p) => p.place_name || p.title)
    .slice(0, 16);
  return {
    ...settlement, profile, today, checkins,
    todayCheckins: checkins.filter(item => item.checkin_date === today),
    settings: settings.data ?? [],
    foodPlaces,
  };
}

export async function getAdminPartnerCheckinData() {
  await requireAdmin();
  const supabase = await createClient();
  const today = dateInShanghai();
  const monthStart = `${today.slice(0, 7)}-01`;
  const historyStart = new Date(
    new Date(`${today}T12:00:00+08:00`).getTime() - 400 * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  const { partner } = await getCoupleContext();

  const placesRes = await supabase.from("places").select("place_name,title,place_type")
    .is("deleted_at", null).order("visit_date", { ascending: false }).limit(30);
  const foodPlaces = ((placesRes.data ?? []) as Array<{ place_name: string; title: string; place_type: string }>)
    .filter((p) => ["food", "restaurant", "cafe", "date", "other"].includes(p.place_type))
    .map((p) => p.place_name || p.title)
    .slice(0, 16);

  if (!partner) {
    return {
      partner: null,
      today,
      todayCheckins: [],
      recentCheckins: [],
      streak: 0,
      missedStreak: 0,
      monthCompleteDays: 0,
      foodPlaces,
    };
  }

  const [checkinsResult, stateResult] = await Promise.all([
    supabase.from("checkins").select("*").eq("user_id", partner.id)
      .gte("checkin_date", historyStart).order("checkin_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("checkin_settlement_state").select("consecutive_missed")
      .eq("user_id", partner.id).maybeSingle(),
  ]);
  const data = checkinsResult.data;
  const checkins = (data ?? []) as Checkin[];
  const normalMonthItems = checkins.filter(
    (item) =>
      item.checkin_date >= monthStart && item.checkin_kind !== "makeup",
  );
  const recentCheckins = await signCheckinImages(checkins.slice(0, 30));

  return {
    partner,
    today,
    todayCheckins: recentCheckins.filter(
      (item) => item.checkin_date === today,
    ),
    recentCheckins,
    streak: calculateStreak(checkins, today),
    missedStreak: checkins.some((item) => item.checkin_date === today && item.checkin_kind === "normal")
      ? 0 : (stateResult.data?.consecutive_missed ?? 0),
    monthCompleteDays: new Set(
      normalMonthItems
        .map((item) => item.checkin_date)
        .filter(
          (date) =>
            normalMonthItems.filter((item) => item.checkin_date === date)
              .length === 2,
        ),
    ).size,
    foodPlaces,
  };
}

export async function getShopData() {
  const { profile } = await requireUser();
  const supabase = await createClient();
  const [walletRes, productsRes] = await Promise.all([
    supabase
      .from("wallet_balances")
      .select("*")
      .eq("user_id", profile.id)
      .single(),
    supabase
      .from("products")
      .select("*")
      .eq("is_hidden", false)
      .neq("status", "inactive")
      .order("is_featured", { ascending: false })
      .order("price"),
  ]);
  return {
    wallet: walletRes.data as WalletBalance | null,
    products: (productsRes.data ?? []) as Product[],
  };
}

export async function getProduct(id: string) {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data as Product | null;
}

export async function getOrders(limit?: number) {
  const { profile } = await requireUser();
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("*")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });
  if (limit) query = query.limit(limit);
  const { data } = await query;
  return (data ?? []) as Order[];
}

export async function getOrder(id: string) {
  const { profile } = await requireUser();
  const supabase = await createClient();
  const [orderRes, transactionsRes, { partner }] =
    await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .eq("id", id)
        .eq("user_id", profile.id)
        .maybeSingle(),
      supabase
        .from("wallet_transactions")
        .select("*")
        .eq("related_order_id", id)
        .eq("user_id", profile.id)
        .order("created_at"),
      getCoupleContext(),
    ]);
  return {
    order: orderRes.data as Order | null,
    transactions: (transactionsRes.data ?? []) as WalletTransaction[],
    partner,
  };
}

export async function getWalletData() {
  const { profile } = await requireUser();
  const supabase = await createClient();
  if (profile.role !== "admin") {
    const { error } = await supabase.rpc("settle_my_checkin_days");
    if (error) throw new Error(`签到结算失败：${error.message}`);
  }
  const [walletRes, transactionsRes, { partner }] =
    await Promise.all([
      supabase
        .from("wallet_balances")
        .select("*")
        .eq("user_id", profile.id)
        .single(),
      supabase
        .from("wallet_transactions")
        .select("*")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(100),
      getCoupleContext(),
    ]);
  return {
    wallet: walletRes.data as WalletBalance | null,
    transactions: (transactionsRes.data ?? []) as WalletTransaction[],
    partner,
  };
}

export async function getMemoriesData(date?: string, category = "all", position?: string) {
  const { profile, profiles, partner } = await getCoupleContext();
  const supabase = await createClient();
  const memberIds = partner ? [profile.id, partner.id] : [profile.id];
  const cursor = readAlbumCursor(position);
  const order = { ascending: cursor?.newer ?? false };
  const includeMeals = category === "all" || category === "food";
  const includePhotos = category !== "report";
  const includeReports = category === "all" || category === "report";

  let meals = supabase.from("checkins")
    .select("id,user_id,checkin_date,created_at,image_url,type").in("user_id", memberIds)
    .order("checkin_date", order).order("created_at", order).order("id", order).limit(ALBUM_PAGE_SIZE + 1);
  let photos = supabase.from("memory_photos")
    .select("id,user_id,photo_date,created_at,image_url,caption")
    .in("user_id", memberIds).is("deleted_at", null)
    .order("photo_date", order).order("created_at", order).order("id", order).limit(ALBUM_PAGE_SIZE + 1);
  let reports = supabase.from("couple_reports")
    .select("id,user_id,report_date,created_at,image_url,note,address")
    .in("user_id", memberIds).is("deleted_at", null)
    .order("report_date", order).order("created_at", order).order("id", order).limit(ALBUM_PAGE_SIZE + 1);

  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    meals = meals.eq("checkin_date", date);
    photos = photos.eq("photo_date", date);
    reports = reports.eq("report_date", date);
  }
  if (category !== "all" && category !== "report") {
    photos = photos.eq("category", category === "life" ? "daily" : category);
  }
  if (cursor) {
    meals = meals.or(albumBoundary(cursor, "checkin"));
    photos = photos.or(albumBoundary(cursor, "memory"));
    reports = reports.or(albumBoundary(cursor, "report"));
  }

  const [mealResult, photoResult, reportResult] = await Promise.all([
    includeMeals ? meals : null,
    includePhotos ? photos : null,
    includeReports ? reports : null,
  ]);
  if (mealResult?.error || photoResult?.error) throw new Error("相册读取失败，请稍后重试。");
  if (reportResult?.error && !isMissingReportSchemaError(reportResult.error)) {
    throw new Error("相册读取失败，请稍后重试。");
  }
  const reportRows = reportResult?.error ? [] : ((reportResult?.data ?? []) as Pick<CoupleReport, "id" | "user_id" | "report_date" | "created_at" | "image_url" | "note" | "address">[]);

  const page = albumPage([
    ...((mealResult?.data ?? []) as Pick<Checkin, "id" | "user_id" | "checkin_date" | "created_at" | "image_url" | "type">[]).map(item => ({
      id: `checkin-${item.id}`, source: "checkin" as const, sourceId: item.id,
      date: item.checkin_date, createdAt: item.created_at, path: item.image_url, ownerId: item.user_id,
      caption: item.type === "lunch" ? "认真吃了午饭" : "认真吃了晚饭",
    })),
    ...((photoResult?.data ?? []) as Pick<MemoryPhoto, "id" | "user_id" | "photo_date" | "created_at" | "image_url" | "caption">[]).map(item => ({
      id: `photo-${item.id}`, source: "memory" as const, sourceId: item.id,
      date: item.photo_date, createdAt: item.created_at, path: item.image_url, ownerId: item.user_id,
      caption: item.caption || "那天留下的生活照片",
    })),
    ...reportRows.map(item => ({
      id: `report-${item.id}`, source: "report" as const, sourceId: item.id,
      date: item.report_date, createdAt: item.created_at, path: item.image_url, ownerId: item.user_id,
      caption: item.note || item.address || "此刻的报备照片",
    })),
  ], cursor);

  const paths = (source: AlbumSource) => page.items.filter(row => row.source === source).map(row => row.path);
  const [mealUrls, photoUrls, reportUrls] = await Promise.all([
    signStorageUrls("checkin-images", paths("checkin")),
    signStorageUrls("life-images", paths("memory")),
    signStorageUrls("report-images", paths("report")),
  ]);
  return {
    previous: page.previous,
    next: page.next,
    items: page.items.map(({ path, ownerId, ...row }) => ({
      ...row,
      signedUrl: (row.source === "checkin" ? mealUrls : row.source === "report" ? reportUrls : photoUrls).get(path) ?? null,
      owner: profiles.find(person => person.id === ownerId) ?? null,
    })),
  };
}

export async function getProfileData() {
  const { profile } = await requireUser();
  const supabase = await createClient();
  const [checkinsRes, transactionsRes, ordersRes] = await Promise.all([
    supabase
      .from("checkins")
      .select("*")
      .eq("user_id", profile.id)
      .order("checkin_date", { ascending: false }),
    supabase.from("wallet_transactions").select("*").eq("user_id", profile.id),
    supabase.from("orders").select("*").eq("user_id", profile.id),
  ]);
  const checkins = (checkinsRes.data ?? []) as Checkin[];
  const transactions = (transactionsRes.data ?? []) as WalletTransaction[];
  return {
    profile,
    avatarUrl: getPublicImageUrl("avatars", profile.avatar_url),
    totalCheckins: checkins.length,
    streak: calculateStreak(checkins, dateInShanghai()),
    totalEarned: transactions
      .filter((item) => item.direction === "income")
      .reduce((sum, item) => sum + item.amount, 0),
    totalSpent: Math.abs(
      transactions
        .filter((item) => item.direction === "expense")
        .reduce((sum, item) => sum + item.amount, 0),
    ),
    totalOrders: (ordersRes.data ?? []).length,
  };
}

export async function getAdminDashboard() {
  const { profile } = await requireAdmin();
  const supabase = await createClient();
  const today = dateInShanghai();
  const [
    profilesRes,
    relationshipRes,
    walletsRes,
    checkinsRes,
    ordersRes,
    transactionsRes,
    moodsRes,
    responsesRes,
    notesRes,
    wishesRes,
    wishMetaRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at"),
    supabase
      .from("relationship_settings")
      .select("*")
      .eq("id", true)
      .maybeSingle(),
    supabase.from("wallet_balances").select("*"),
    supabase
      .from("checkins")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("wallet_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("moods").select("*").eq("mood_date", today),
    supabase
      .from("mood_responses")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("daily_notes").select("*").eq("note_date", today),
    supabase
      .from("wishes")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase.from("wish_admin_meta").select("*"),
  ]);
  const profiles = (profilesRes.data ?? []) as Profile[];
  const relationship = relationshipRes.data as RelationshipSettings | null;
  const user = resolvePartnerProfile(profile, profiles, relationship);
  const wallets = (walletsRes.data ?? []) as WalletBalance[];
  const wallet = user
    ? (wallets.find((item) => item.user_id === user.id) ?? null)
    : null;
  const checkins = (checkinsRes.data ?? []) as Checkin[];
  const userCheckins = user
    ? checkins.filter((item) => item.user_id === user.id)
    : [];
  const orders = ((ordersRes.data ?? []) as Order[]).filter(
    (item) => item.user_id === user?.id,
  );
  const transactions = (
    (transactionsRes.data ?? []) as WalletTransaction[]
  ).filter((item) => item.user_id === user?.id);
  const mood =
    ((moodsRes.data ?? []) as Mood[]).find(
      (item) => item.user_id === user?.id,
    ) ?? null;
  const response = mood
    ? (((responsesRes.data ?? []) as MoodResponse[]).find(
        (item) => item.mood_id === mood.id,
      ) ?? null)
    : null;
  const note =
    ((notesRes.data ?? []) as DailyNote[]).find(
      (item) => item.user_id === user?.id,
    ) ?? null;
  const wishMeta = (wishMetaRes.data ?? []) as WishAdminMeta[];
  const recentWishes = ((wishesRes.data ?? []) as Wish[])
    .filter((item) => item.user_id === user?.id)
    .slice(0, 3)
    .map((wish) => ({
      wish,
      meta: wishMeta.find((item) => item.wish_id === wish.id) ?? null,
    }));
  const monthPrefix = today.slice(0, 7);
  return {
    user,
    wallet,
    today,
    mood,
    response,
    note,
    lunchDone: userCheckins.some(
      (item) => item.checkin_date === today && item.type === "lunch",
    ),
    dinnerDone: userCheckins.some(
      (item) => item.checkin_date === today && item.type === "dinner",
    ),
    recentWishes,
    actionOrders: orders
      .filter((item) =>
        ["pending", "approved", "pending_fulfillment"].includes(item.status),
      )
      .slice(0, 4),
    streak: calculateStreak(userCheckins, today),
    monthCompleteDays: new Set(
      userCheckins
        .filter((item) => item.checkin_kind !== "makeup")
        .filter((item) => item.checkin_date.startsWith(monthPrefix))
        .map((item) => item.checkin_date)
        .filter(
          (date) =>
            userCheckins.filter(
              (item) =>
                item.checkin_date === date && item.checkin_kind !== "makeup",
            ).length === 2,
        ),
    ).size,
    lunchCount: userCheckins.filter((item) => item.type === "lunch").length,
    dinnerCount: userCheckins.filter((item) => item.type === "dinner").length,
    totalGranted: transactions
      .filter((item) => item.direction === "income")
      .reduce((sum, item) => sum + item.amount, 0),
    totalSpent: Math.abs(
      transactions
        .filter((item) => item.direction === "expense")
        .reduce((sum, item) => sum + item.amount, 0),
    ),
    pendingOrders: orders.filter((item) => item.status === "pending").length,
    orderCount: orders.length,
    recentCheckins: await signCheckinImages(userCheckins.slice(0, 6)),
    recentOrders: orders.slice(0, 6),
  };
}

export async function getAdminProducts() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });
  return (data ?? []) as Product[];
}

export async function getAdminProduct(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data as Product | null;
}

export async function getAdminProductMysteryDetails(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("product_mystery_details")
    .select("*")
    .eq("product_id", id)
    .maybeSingle();
  return data as ProductMysteryDetails | null;
}

export async function getAdminOrders() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  return (data ?? []) as Order[];
}

export async function getAdminOrder(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const [orderRes, eventsRes, orderMysteryRes] = await Promise.all([
    supabase.from("orders").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("order_events")
      .select("*")
      .eq("order_id", id)
      .order("created_at"),
    supabase.from("order_mystery_details").select("*").eq("order_id", id).maybeSingle(),
  ]);
  const order = orderRes.data as Order | null;
  const productMysteryRes = order?.product_id
    ? await supabase.from("product_mystery_details").select("*").eq("product_id", order.product_id).maybeSingle()
    : { data: null };
  return {
    order,
    events: (eventsRes.data ?? []) as OrderEvent[],
    orderMystery: (orderMysteryRes.data as OrderMysteryDetails | null) ?? null,
    productMystery: (productMysteryRes.data as ProductMysteryDetails | null) ?? null,
  };
}

export async function getAdminWalletData() {
  await requireAdmin();
  const supabase = await createClient();
  const [profilesRes, walletsRes, transactionsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("role", "user")
      .order("created_at"),
    supabase.from("wallet_balances").select("*"),
    supabase
      .from("wallet_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  return {
    profiles: (profilesRes.data ?? []) as Profile[],
    wallets: (walletsRes.data ?? []) as WalletBalance[],
    transactions: (transactionsRes.data ?? []) as WalletTransaction[],
  };
}

export async function getAdminSettings() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("system_settings")
    .select("*")
    .order("key");
  return (data ?? []) as SystemSetting[];
}
