import "server-only";

import { requireUser } from "@/lib/auth";
import { addDays, dateInShanghai, resolvePartnerProfile } from "@/lib/life";
import { isMissingReportSchemaError } from "@/lib/report-tags";
import { createClient } from "@/lib/supabase/server";
import { getPublicImageUrl } from "@/lib/utils";
import type {
  CoupleReport,
  Profile,
  RelationshipSettings,
} from "@/types/database";

export type ReportFeedItem = CoupleReport & {
  signed_url: string | null;
  author_name: string;
  author_avatar: string | null;
  is_mine: boolean;
};

export type ReportDateGroup = {
  date: string;
  items: ReportFeedItem[];
};

export type ReportsPageData = {
  schemaMissing: boolean;
  profile: Profile;
  partner: Profile | null;
  today: string;
  todayReward: number;
  groups: ReportDateGroup[];
  totalCount: number;
};

export type PartnerLatestReport = {
  id: string;
  tag: CoupleReport["tag"];
  address: string | null;
  note: string | null;
  created_at: string;
  signed_url: string | null;
  author_name: string;
};

export async function signedReportImages<T extends { image_url: string }>(
  items: T[],
): Promise<Array<T & { signed_url: string | null }>> {
  if (!items.length) return [];
  const supabase = await createClient();
  const paths = items.map((item) => item.image_url);
  const { data } = await supabase.storage
    .from("report-images")
    .createSignedUrls(paths, 3600);
  const urls = new Map(
    paths.map((path, index) => [path, data?.[index]?.signedUrl ?? null]),
  );
  return items.map((item) => ({
    ...item,
    signed_url: urls.get(item.image_url) ?? null,
  }));
}

export async function getReportsData({
  days = 14,
}: { days?: number } = {}): Promise<ReportsPageData> {
  const { profile } = await requireUser();
  const supabase = await createClient();
  const today = dateInShanghai();
  const since = addDays(today, -(Math.max(1, days) - 1));

  const [reportsRes, todayRewardRes, relationshipRes, profilesRes] =
    await Promise.all([
      supabase
        .from("couple_reports")
        .select("*", { count: "exact" })
        .is("deleted_at", null)
        .gte("report_date", since)
        .order("created_at", { ascending: false })
        .limit(120),
      supabase
        .from("report_receipts")
        .select("reward")
        .gt("reward", 0)
        .eq("user_id", profile.id)
        .eq("report_date", today),
      supabase
        .from("relationship_settings")
        .select("*")
        .eq("id", true)
        .maybeSingle(),
      supabase.from("profiles").select("*").order("created_at"),
    ]);

  const relationship = relationshipRes.data as RelationshipSettings | null;
  const profiles = (profilesRes.data ?? []) as Profile[];
  const partner = resolvePartnerProfile(profile, profiles, relationship);

  if (
    isMissingReportSchemaError(reportsRes.error) ||
    isMissingReportSchemaError(todayRewardRes.error)
  ) {
    return {
      schemaMissing: true,
      profile,
      partner,
      today,
      todayReward: 0,
      groups: [],
      totalCount: 0,
    };
  }

  if (reportsRes.error) throw reportsRes.error;
  if (todayRewardRes.error) throw todayRewardRes.error;

  const rawReports = (reportsRes.data ?? []) as CoupleReport[];
  const signed = await signedReportImages(rawReports);
  const profileMap = new Map<string, Profile>(
    profiles.map((item) => [item.id, item]),
  );
  if (!profileMap.has(profile.id)) {
    profileMap.set(profile.id, profile);
  }

  const enriched: ReportFeedItem[] = signed.map((item) => {
    const author = profileMap.get(item.user_id);
    return {
      ...item,
      author_name: author?.nickname ?? (item.user_id === profile.id ? profile.nickname : "TA"),
      author_avatar: getPublicImageUrl("avatars", author?.avatar_url),
      is_mine: item.user_id === profile.id,
    };
  });

  const groupMap = new Map<string, ReportFeedItem[]>();
  for (const item of enriched) {
    const list = groupMap.get(item.report_date) ?? [];
    list.push(item);
    groupMap.set(item.report_date, list);
  }

  const groups: ReportDateGroup[] = Array.from(groupMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({ date, items }));

  const todayReward = Math.min(
    10,
    (todayRewardRes.data ?? []).reduce(
      (sum, row) => sum + Number((row as { reward?: number }).reward ?? 0),
      0,
    ),
  );

  return {
    schemaMissing: false,
    profile,
    partner,
    today,
    todayReward,
    groups,
    totalCount: reportsRes.count ?? enriched.length,
  };
}

export async function getLatestPartnerReport(
  partnerId?: string | null,
  partnerName?: string | null,
): Promise<PartnerLatestReport | null> {
  const { profile } = await requireUser();
  const supabase = await createClient();

  let query = supabase
    .from("couple_reports")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1);

  if (partnerId) {
    query = query.eq("user_id", partnerId);
  } else {
    query = query.neq("user_id", profile.id);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingReportSchemaError(error)) return null;
    return null;
  }

  const latest = (data?.[0] ?? null) as CoupleReport | null;
  if (!latest) return null;

  const [signed] = await signedReportImages([latest]);
  return {
    id: latest.id,
    tag: latest.tag,
    address: latest.address,
    note: latest.note,
    created_at: latest.created_at,
    signed_url: signed?.signed_url ?? null,
    author_name: partnerName ?? "TA",
  };
}
