"use server";

import { safeReturnTo } from "@/lib/url-safety";
import { hasWechatConfig, sendWechatNotice } from "@/lib/wechat-push";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireUser } from "@/lib/auth";
import { loginErrorMessage } from "@/lib/login-error";
import { getCheckinWindow } from "@/lib/checkin-windows";
import { wgs84ToGcj02 } from "@/lib/geo";
import { dateInShanghai } from "@/lib/life";
import {
  derivePushClaimToken,
  derivePushPruneToken,
  hashPushEndpoint,
  isAllowedWebPushEndpoint,
  isPushChannelConfigured,
  maskBarkUrl,
  normalizeBarkUrl,
  notifyLinkedPartner,
  sealPushValue,
  type PushPayload,
} from "@/lib/push-notify";
import { REPORT_REACTION_MAP } from "@/lib/report-tags";
import { deleteConfirmedOrphans } from "@/lib/storage-admin";
import type {
  CheckinType,
  MemoryPhotoCategory,
  MoodValue,
  ProductCategory,
  ProductStatus,
  ProductType,
  ReportReactionEmoji,
  ReportTag,
  WishCategory,
  WishStatus,
} from "@/types/database";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageSize = 5 * 1024 * 1024;

function target(path: string, kind: "ok" | "error", message: string) {
  const hashIndex = path.indexOf("#");
  const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  return `${base}${base.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(message)}${hash}`;
}

function errorText(error: unknown) {
  const raw = error && typeof error === "object" && "message" in error ? String(error.message) : String(error);
  if (
    [
      "请选择一张照片。",
      "只支持 JPG、PNG 或 WebP 图片。",
      "图片不能超过 5MB。",
    ].includes(raw)
  )
    return raw;
  const map: Record<string, string> = {
    ALREADY_CHECKED_IN: "今天的这顿饭已经打过卡啦～",
    INSUFFICIENT_BALANCE: "奶龙币还不够，再攒一点吧。",
    INVALID_FROZEN_BALANCE: "冻结余额状态不正确，请刷新后再试。",
    PRODUCT_UNAVAILABLE: "这个奖励已经下架啦。",
    OUT_OF_STOCK: "这个奖励已经被兑换完啦。",
    ORDER_CANNOT_CANCEL: "这个兑换已经由管理员处理，不能取消啦。",
    ORDER_ALREADY_PROCESSED: "这笔兑换已经处理过啦。",
    ORDER_NOT_READY: "这笔兑换还没到可以完成的状态。",
    ADMIN_REQUIRED: "只有管理员可以进行这项操作。",
    ADMIN_CHECKIN_DISABLED: "管理员账户只能查看对方签到，不参与签到。",
    ADMIN_REDEMPTION_DISABLED: "管理员账户请前往商品管理页面。",
    REASON_REQUIRED: "请填写清楚调整奶龙币的原因。",
    AMOUNT_CANNOT_BE_ZERO: "调整数量不能为 0。",
    INVALID_IMAGE_PATH: "照片路径校验失败，请重新上传。",
    CHECKIN_WINDOW_CLOSED_LUNCH: "午间签到只在每天 11:00–14:00 开放。",
    CHECKIN_WINDOW_CLOSED_DINNER: "晚间签到只在每天 16:00–22:00 开放。",
    CHECKIN_NOT_STARTED_LUNCH: "午间签到还没开始，请在 11:00 后再来。",
    CHECKIN_NOT_STARTED_DINNER: "晚间签到还没开始，请在 16:00 后再来。",
    INVALID_CHECKIN_KIND: "签到类型不正确，请刷新后再试。",
    INVALID_CHECKIN_DATE: "补签日期不正确，请选择账户创建后至今天的日期。",
    NORMAL_CHECKIN_TODAY_ONLY: "准时签到只能登记今天。",
    RELEASE_NOT_AVAILABLE: "这条更新公告已经停用，请刷新页面。",
    PUBLISHED_VERSION_IMMUTABLE: "已发布版本号不能修改，请创建新版本公告。",
    INVALID_MOOD_DATE: "不能记录未来的心情。",
    MOOD_NOTE_TOO_LONG: "心情备注不能超过 500 个字。",
    TOO_MANY_MOOD_TAGS: "心情标签最多选择 8 个。",
    INVALID_RESPONSE: "请填写 1～300 个字的回应。",
    INVALID_REWARD: "回应奖励数量不正确。",
    RESPONSE_REWARD_IMMUTABLE:
      "这次回应已经发过奖励，之后只能修改文字，不能重复改动奖励。",
    MYSTERY_NOT_READY: "奶龙还在准备这个惊喜，请再等一下。",
    MYSTERY_ALREADY_REVEALED: "这个惊喜已经揭晓，不能再修改啦。",
    PARTNER_REQUIRED: "请先在系统设置中绑定情侣双方账号。",
    CANNOT_RESPOND_SELF: "不能给自己的心情写回信哦。",
    NOTE_NOT_FOUND: "没有找到这句今日留言。",
    INVALID_NOTE: "请检查小纸条标题和内容字数。",
    REPORT_PAIR_REQUIRED: "请先在情侣设置中绑定双方账号。",
    REPORT_TOO_FREQUENT: "刚刚报备过啦，30 秒后再来～",
    AUTH_REQUIRED: "请先登录再进行操作。",
    LOCATION_REQUIRED: "需要先获取当前位置才能报备。",
    INVALID_REQUEST_ID: "提交编号无效，请重新提交。",
    submit_report: "报备功能暂不可用，请稍后再试。",
    couple_reports: "报备功能暂不可用，请稍后再试。",
  };
  return (
    Object.entries(map).find(([key]) => raw.includes(key))?.[1] ??
    "操作没有成功，请稍后再试。"
  );
}

function validateImage(file: File) {
  if (!file || file.size === 0) throw new Error("请选择一张照片。");
  if (!imageTypes.has(file.type))
    throw new Error("只支持 JPG、PNG 或 WebP 图片。");
  if (file.size > maxImageSize) throw new Error("图片不能超过 5MB。");
}

function extensionFor(file: File) {
  return file.type === "image/png"
    ? "png"
    : file.type === "image/webp"
      ? "webp"
      : "jpg";
}

function storageDatePath() {
  const date = dateInShanghai();
  return `${date.slice(0, 4)}/${date.slice(5, 7)}`;
}

export async function loginAction(formData: FormData) {
  const parsed = z
    .object({ email: z.string().trim().pipe(z.email()), password: z.string().min(6) })
    .safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
  if (!parsed.success)
    redirect(target("/login", "error", "请填写正确的邮箱和密码。"));

  const supabase = await createClient(AbortSignal.timeout(12_000));
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error)
    redirect(target("/login", "error", loginErrorMessage(error)));
  redirect("/");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

type Client = Awaited<ReturnType<typeof createClient>>;

function schedulePartnerPush(supabase: Client, payload: PushPayload) {
  try {
    after(() => notifyLinkedPartner(supabase, payload, sendWechatNotice));
  } catch {
    void notifyLinkedPartner(supabase, payload, sendWechatNotice);
  }
}

export async function saveWechatModeAction(formData: FormData) {
  const { profile } = await requireUser();
  const mode = z.enum(["off", "day", "all"]).safeParse(formData.get("wechat_mode"));
  const path = "/profile#wechat";
  if (!mode.success || (mode.data !== "off" && (!hasWechatConfig() || !isPushChannelConfigured()))) {
    redirect(target(path, "error", "微信提醒暂时不可用。"));
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("user_notification_channels")
    .update({ wechat_mode: mode.data, updated_at: new Date().toISOString() })
    .eq("user_id", profile.id).not("sealed_wechat_openid", "is", null)
    .select("wechat_mode").maybeSingle();
  if (error || !data) redirect(target(path, "error", "未能保存，请检查微信绑定。"));
  revalidatePath("/profile");
  redirect(target(path, "ok", mode.data === "off" ? "微信提醒已关闭。" : "微信提醒已更新。"));
}

async function currentImage(client: Client, table: "products" | "places" | "wishes", id?: string | null) {
  if (!id) return null;
  const { data, error } = await client.from(table).select("image_url").eq("id", id).single();
  if (error) throw error;
  return data.image_url as string | null;
}

async function removeImage(client: Client, bucket: string, path: string) {
  try {
    const { data, error } = await client.storage.from(bucket).remove([path]);
    if (error || !data?.length) console.warn("图片清理未确认", bucket, error?.name);
  } catch {
    console.warn("图片清理失败", bucket);
  }
}

export async function submitCheckinAction(formData: FormData) {
  const { profile } = await requireUser();
  if (profile.role === "admin") {
    redirect(target("/checkin", "error", "管理员账户只能查看对方签到，不参与签到。"));
  }
  const type = formData.get("type");
  const file = formData.get("image");
  const requestId = z.uuid().safeParse(formData.get("request_id"));
  const rawDate = formData.get("checkin_date");
  const checkinDate = z.iso.date().safeParse(rawDate || dateInShanghai());
  if (
    (type !== "lunch" && type !== "dinner") ||
    !(file instanceof File) ||
    !requestId.success || !checkinDate.success
  ) {
    redirect(target("/checkin", "error", "签到信息不完整，请重新选择。"));
  }

  let uploadedPath: string | null = null;
  let isMakeup = false;
  let reward = 0;
  let totalReward = 0;
  try {
    const checkinType = type as CheckinType;
    const window = getCheckinWindow(checkinType);
    if (checkinDate.data === dateInShanghai() && window.isBeforeWindow) {
      throw new Error(
        checkinType === "lunch"
          ? "CHECKIN_NOT_STARTED_LUNCH"
          : "CHECKIN_NOT_STARTED_DINNER",
      );
    }
    isMakeup = checkinDate.data < dateInShanghai() || window.isMakeup;
    validateImage(file);
    const supabase = await createClient();
    const path = `${profile.id}/${storageDatePath()}/${crypto.randomUUID()}.${extensionFor(file)}`;
    const { error: uploadError } = await supabase.storage
      .from("checkin-images")
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
        cacheControl: "31536000",
      });
    if (uploadError) throw uploadError;
    uploadedPath = path;

    const { data, error } = await supabase.rpc("submit_checkin", {
      p_type: checkinType,
      p_image_url: path,
      p_request_id: requestId.data,
      p_checkin_kind: isMakeup ? "makeup" : "normal",
      p_checkin_date: checkinDate.data,
    });
    if (error) throw error;
    if (data?.idempotent === true) {
      uploadedPath = null;
      const { data: saved, error: lookupError } = await supabase.from("checkins")
        .select("image_url").eq("user_id", profile.id).eq("request_id", requestId.data).single();
      if (lookupError || !saved?.image_url) console.warn("无法核对重复签到图片，已跳过清理");
      else if (saved.image_url !== path) await removeImage(supabase, "checkin-images", path);
    }
    reward = Number((data as { meal_reward?: number } | null)?.meal_reward ?? 0);
    totalReward = Number((data as { reward?: number } | null)?.reward ?? 0);
    if (data?.idempotent !== true) {
      schedulePartnerPush(supabase, {
        title: `${profile.nickname} 完成了${checkinType === "lunch" ? "午间" : "晚间"}${isMakeup ? "补签" : "吃饭签到"}`,
        body: isMakeup ? "补上了一餐好好吃饭的记录～" : "按时吃饭打卡啦，点开看看今天吃了什么～",
        url: "/checkin",
        tag: `checkin-${checkinDate.data}-${checkinType}`,
      });
    }
  } catch (error) {
    if (uploadedPath) {
      const supabase = await createClient();
      await removeImage(supabase, "checkin-images", uploadedPath);
    }
    redirect(target("/checkin", "error", errorText(error)));
  }
  revalidatePath("/");
  revalidatePath("/checkin");
  redirect(
    target(
      `/checkin?feedback=${isMakeup ? "makeup" : "normal"}&earned=${totalReward}&receipt=${requestId.data}`,
      "ok",
      isMakeup
        ? `补签成功，本次获得 ${reward} 枚奶龙币。补签不算有效签到。`
        : "今日份好好吃饭任务完成，奶龙币到账啦！",
    ),
  );
}

export async function redeemAction(formData: FormData) {
  const { profile } = await requireUser();
  if (profile.role === "admin") redirect("/admin/products");
  const id = z.uuid().safeParse(formData.get("product_id"));
  const requestId = z.uuid().safeParse(formData.get("request_id"));
  if (!id.success || !requestId.success)
    redirect(target("/shop", "error", "没有找到这个奖励。"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_redemption", {
    p_product_id: id.data,
    p_request_id: requestId.data,
  });
  if (error) redirect(target(`/shop/${id.data}`, "error", errorText(error)));
  schedulePartnerPush(supabase, {
    title: `${profile.nickname} 发起了兑换申请`,
    body: "快回小屋看看 TA 想要什么小奖励吧～",
    url: "/admin/orders",
    tag: "order-new",
  });
  revalidatePath("/");
  revalidatePath("/orders");
  redirect(
    target("/orders", "ok", "兑换申请已经送出去啦，已经告诉他，等他确认～"),
  );
}

export async function cancelOrderAction(formData: FormData) {
  await requireUser();
  const id = z.uuid().safeParse(formData.get("order_id"));
  if (!id.success) redirect(target("/orders", "error", "没有找到这笔兑换。"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_redemption", {
    p_order_id: id.data,
  });
  if (error) redirect(target(`/orders/${id.data}`, "error", errorText(error)));
  revalidatePath("/");
  revalidatePath("/wallet");
  redirect(target("/orders", "ok", "兑换已取消，冻结的奶龙币已经回来啦。"));
}

export async function updateProfileAction(formData: FormData) {
  const { profile } = await requireUser();
  const nickname = z
    .string()
    .trim()
    .min(1)
    .max(30)
    .safeParse(formData.get("nickname"));
  if (!nickname.success)
    redirect(target("/profile", "error", "昵称需要是 1～30 个字。"));
  const supabase = await createClient();
  let avatarPath = profile.avatar_url;
  const previousAvatar = profile.avatar_url;
  let uploadedAvatar: string | null = null;
  const file = formData.get("avatar");
  try {
    if (file instanceof File && file.size > 0) {
      validateImage(file);
      avatarPath = `${profile.id}/${crypto.randomUUID()}.${extensionFor(file)}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(avatarPath, file, {
          contentType: file.type,
          upsert: false,
          cacheControl: "31536000",
        });
      if (uploadError) throw uploadError;
      uploadedAvatar = avatarPath;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ nickname: nickname.data, avatar_url: avatarPath })
      .eq("id", profile.id);
    if (error) throw error;
    if (uploadedAvatar && previousAvatar && previousAvatar !== uploadedAvatar) {
      await removeImage(supabase, "avatars", previousAvatar);
    }
  } catch (error) {
    if (uploadedAvatar) {
      await supabase.storage.from("avatars").remove([uploadedAvatar]);
    }
    redirect(target("/profile", "error", errorText(error)));
  }
  revalidatePath("/", "layout");
  redirect(target("/profile", "ok", "个人资料已经更新啦。"));
}

const productSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]).optional(),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(1000),
  price: z.coerce.number().int().positive(),
  stock: z.coerce.number().int().nonnegative(),
  category: z.enum(["food", "date", "gift", "game", "special", "other"]),
  status: z.enum(["active", "inactive", "sold_out"]),
  product_type: z.enum(["normal", "mystery"]),
  mystery_hint: z.string().trim().max(300),
});

export async function saveProductAction(formData: FormData) {
  await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    redirect(
      target("/admin/products", "error", "请检查商品名称、价格、库存和分类。"),
    );
  const supabase = await createClient();
  const id = parsed.data.id || null;
  const surprise = parsed.data.product_type === "mystery"
    ? z.object({
        surprise_title: z.string().trim().min(1).max(100),
        surprise_content: z.string().trim().min(1).max(1000),
      }).safeParse(Object.fromEntries(formData))
    : null;
  if (surprise && !surprise.success)
    redirect(target(id ? `/admin/products/${id}` : "/admin/products/new", "error", "请填写惊喜箱的真实内容。"));
  const productId = id ?? crypto.randomUUID();
  let uploadedImage: string | null = null;
  const file = formData.get("image");
  try {
    const previousImage = await currentImage(supabase, "products", parsed.data.id);
    if (file instanceof File && file.size > 0) {
      validateImage(file);
      const imagePath = `products/${productId}/${storageDatePath()}/${crypto.randomUUID()}.${extensionFor(file)}`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(imagePath, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
      if (uploadError) throw uploadError;
      uploadedImage = imagePath;
    }
    const payload = {
      name: parsed.data.name,
      description: parsed.data.description,
      price: parsed.data.price,
      stock: parsed.data.stock,
      category: parsed.data.category as ProductCategory,
      status: parsed.data.status as ProductStatus,
      product_type: parsed.data.product_type as ProductType,
      mystery_hint: parsed.data.mystery_hint,
      ...(uploadedImage && { image_url: uploadedImage }),
      is_hidden: formData.get("is_hidden") === "on",
      is_featured: formData.get("is_featured") === "on",
    };
    const { error } = await supabase.rpc("save_house_product", {
      p_id: productId, p_new: !id, p_product: payload, p_surprise: surprise?.data ?? null,
    });
    if (error) throw error;
    if (uploadedImage && previousImage && previousImage !== uploadedImage) {
      await removeImage(supabase, "product-images", previousImage);
    }
  } catch (error) {
    // A lost RPC response can follow a commit. Leave any uncertain file to the delayed orphan scan.
    redirect(
      target(
        id ? `/admin/products/${id}` : "/admin/products/new",
        "error",
        errorText(error),
      ),
    );
  }
  revalidatePath("/shop");
  revalidatePath("/admin/products");
  redirect(
    target("/admin/products", "ok", id ? "商品已经更新。" : "新奖励已经上架。"),
  );
}

export async function deleteProductAction(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().safeParse(formData.get("product_id"));
  if (!id.success)
    redirect(target("/admin/products", "error", "商品编号无效。"));
  const supabase = await createClient();
  const deletion = supabase.from("products").delete().eq("id", id.data);
  const { data: deleted, error } = await deletion.select("image_url").single();
  if (error)
    redirect(
      target(
        "/admin/products",
        "error",
        "已有历史订单的商品不能删除，可以改为下架或隐藏。",
      ),
    );
  if (deleted?.image_url) await removeImage(supabase, "product-images", deleted.image_url);
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  redirect(target("/admin/products", "ok", "商品已经删除。"));
}

export async function processOrderAction(formData: FormData) {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.uuid(),
      action: z.enum(["approve", "reject", "complete"]),
      note: z.string().max(1000),
    })
    .safeParse({
      id: formData.get("order_id"),
      action: formData.get("action"),
      note: formData.get("note") || "",
    });
  if (!parsed.success)
    redirect(target("/admin/orders", "error", "订单操作参数不正确。"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_process_order", {
    p_order_id: parsed.data.id,
    p_action: parsed.data.action,
    p_note: parsed.data.note || null,
  });
  if (error)
    redirect(
      target(`/admin/orders/${parsed.data.id}`, "error", errorText(error)),
    );
  schedulePartnerPush(supabase, {
    title: "你的兑换状态更新啦",
    body:
      parsed.data.action === "approve"
        ? "兑换已批准，准备兑现啦～"
        : parsed.data.action === "complete"
          ? "这份小奖励已经兑现完成 ❤️"
          : "兑换已退回，奶龙币已返还。",
    url: `/orders/${parsed.data.id}`,
    tag: `order-${parsed.data.id}`,
  });
  revalidatePath("/");
  revalidatePath("/wallet");
  revalidatePath("/orders");
  revalidatePath("/admin/orders");
  revalidatePath("/shop");
  redirect(
    target(`/admin/orders/${parsed.data.id}`, "ok", "订单状态已经更新。"),
  );
}

export async function adjustWalletAction(formData: FormData) {
  await requireAdmin();
  const parsed = z
    .object({
      userId: z.uuid(),
      amount: z.coerce
        .number()
        .int()
        .refine((value) => value !== 0),
      reason: z.string().trim().min(2).max(100),
      note: z.string().trim().max(500),
    })
    .safeParse({
      userId: formData.get("user_id"),
      amount: formData.get("amount"),
      reason: formData.get("reason"),
      note: formData.get("note") || "",
    });
  if (!parsed.success)
    redirect(
      target("/admin/wallet", "error", "请输入非零整数数量，并填写调整原因。"),
    );
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_adjust_wallet", {
    p_user_id: parsed.data.userId,
    p_amount: parsed.data.amount,
    p_reason: parsed.data.reason,
    p_note: parsed.data.note || null,
  });
  if (error) redirect(target("/admin/wallet", "error", errorText(error)));
  revalidatePath("/");
  revalidatePath("/wallet");
  revalidatePath("/admin/wallet");
  redirect(target("/admin/wallet", "ok", "奶龙币和对应流水已经一起更新。"));
}

export async function postCoupleNoteAction(formData: FormData) {
  const { profile } = await requireUser();
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(80),
      content: z.string().trim().min(1).max(1000),
    })
    .safeParse({
      title: formData.get("title") || `${profile.nickname}的小纸条`,
      content: formData.get("content"),
    });
  if (!parsed.success) {
    redirect(target("/#note-board", "error", "小纸条内容不能为空。"));
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("post_couple_note", {
    p_title: parsed.data.title,
    p_content: parsed.data.content,
  });
  if (error) redirect(target("/#note-board", "error", errorText(error)));
  schedulePartnerPush(supabase, {
    title: `${profile.nickname} 在小屋贴了张新纸条`,
    body: parsed.data.content.slice(0, 80),
    url: "/#note-board",
    tag: "couple-note",
  });
  revalidatePath("/");
  redirect(target("/#note-board", "ok", "小纸条已经贴好啦。"));
}

export async function dismissCoupleNoteAction(formData: FormData) {
  await requireUser();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) redirect(target("/", "error", "没有找到这张小纸条。"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("dismiss_couple_note", { p_id: id.data });
  if (error) redirect(target("/", "error", errorText(error)));
  revalidatePath("/");
  redirect(target("/", "ok", "这张小纸条已收进回忆。"));
}

export async function updateSettingsAction(formData: FormData) {
  await requireAdmin();
  const keys = [
    "lunch_reward",
    "dinner_reward",
    "daily_complete_reward",
    "streak_7_reward",
    "streak_30_reward",
    "mood_checkin_reward",
  ];
  const updates = keys.map((key) => ({
    key,
    value: Number(formData.get(key)),
  }));
  if (updates.some((item) => !Number.isInteger(item.value) || item.value < 0)) {
    redirect(
      target("/admin/settings", "error", "奖励数量必须是大于等于 0 的整数。"),
    );
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_settings", {
    p_settings: Object.fromEntries(
      updates.map((item) => [item.key, item.value]),
    ),
  });
  if (error) redirect(target("/admin/settings", "error", errorText(error)));
  revalidatePath("/", "layout");
  redirect(target("/admin/settings", "ok", "签到奖励规则已经生效。"));
}

const moodValues = [
  "very_unpleasant",
  "unpleasant",
  "slightly_unpleasant",
  "neutral",
  "slightly_pleasant",
  "pleasant",
  "very_pleasant",
] as const;

export async function saveMoodAction(formData: FormData) {
  await requireUser();
  const parsed = z
    .object({
      date: z.iso.date(),
      value: z.enum(moodValues),
      note: z.string().trim().max(500),
    })
    .safeParse({
      date: formData.get("date"),
      value: formData.get("value"),
      note: formData.get("note") || "",
    });
  const returnTo = safeReturnTo(formData.get("return_to"), "/");
  if (!parsed.success)
    redirect(target(returnTo, "error", "请选择心情，并检查备注内容。"));
  if (parsed.data.date > dateInShanghai())
    redirect(target(returnTo, "error", "不能填写未来日期。"));
  const tags = formData.getAll("tags").map(String).filter(Boolean).slice(0, 8);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_mood", {
    p_mood_date: parsed.data.date,
    p_value: parsed.data.value as MoodValue,
    p_tags: tags,
    p_note: parsed.data.note,
  });
  if (error) redirect(target(returnTo, "error", errorText(error)));
  const result = data as { rewarded?: boolean; reward?: number } | null;
  const rewarded = Boolean(result?.rewarded);
  const todayStr = dateInShanghai();
  schedulePartnerPush(supabase, {
    title: parsed.data.date === todayStr ? "TA 刚刚记录了今天的心情" : `TA 更新了 ${parsed.data.date} 的心情`,
    body: parsed.data.note ? parsed.data.note.slice(0, 80) : "快来看看 TA 感觉怎么样～",
    url: parsed.data.date === todayStr ? "/#mood" : `/calendar/${parsed.data.date}`,
    tag: `couple-mood-${parsed.data.date}`,
  });
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/wallet");
  revalidatePath("/calendar/[date]", "page");
  redirect(
    target(
      returnTo,
      "ok",
      rewarded
        ? `今天的心情已收藏，+${result?.reward ?? 0} 奶龙币到账啦！`
        : "心情已经更新。",
    ),
  );
}

export async function respondToMoodAction(formData: FormData) {
  const { profile } = await requireUser();
  const returnTo = safeReturnTo(formData.get("return_to"), "/");
  const responseContent =
    String(formData.get("quick_content") || "").trim() ||
    String(formData.get("content") || "").trim();
  const parsed = z
    .object({
      moodId: z.uuid(),
      content: z.string().trim().min(1).max(300),
      reward: z.coerce.number().int().min(0).max(100000),
    })
    .safeParse({
      moodId: formData.get("mood_id"),
      content: responseContent,
      reward: profile.role === "admin" ? formData.get("coin_reward") || 0 : 0,
    });
  if (!parsed.success) {
    redirect(target(returnTo, "error", "请填写 1～300 字的回应内容。"));
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_mood", {
    p_mood_id: parsed.data.moodId,
    p_content: parsed.data.content,
    p_coin_reward: parsed.data.reward,
  });
  if (error) redirect(target(returnTo, "error", errorText(error)));
  const { data: moodRow } = await supabase
    .from("moods")
    .select("mood_date")
    .eq("id", parsed.data.moodId)
    .maybeSingle();
  const moodDate = (moodRow as { mood_date?: string } | null)?.mood_date;
  schedulePartnerPush(supabase, {
    title: `${profile.nickname} 回应了你的心情`,
    body: parsed.data.content.slice(0, 80),
    url: moodDate && moodDate !== dateInShanghai() ? `/calendar/${moodDate}` : "/#mood",
    tag: `mood-response-${parsed.data.moodId}`,
  });
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/wallet");
  revalidatePath("/calendar/[date]", "page");
  redirect(target(returnTo, "ok", "回应已经送给 TA 啦 ❤️"));
}

export async function replyToDailyNoteAction(formData: FormData) {
  const { profile } = await requireUser();
  const returnTo = safeReturnTo(formData.get("return_to"), "/");
  const parsed = z
    .object({
      noteId: z.uuid(),
      reply: z.string().trim().min(1).max(200),
    })
    .safeParse({
      noteId: formData.get("note_id"),
      reply: formData.get("reply"),
    });
  if (!parsed.success) {
    redirect(target(returnTo, "error", "回复需要是 1～200 个字。"));
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("reply_to_daily_note", {
    p_note_id: parsed.data.noteId,
    p_reply: parsed.data.reply,
  });
  if (error) redirect(target(returnTo, "error", errorText(error)));
  const { data: noteRow } = await supabase
    .from("daily_notes")
    .select("note_date")
    .eq("id", parsed.data.noteId)
    .maybeSingle();
  const noteDate = (noteRow as { note_date?: string } | null)?.note_date;
  schedulePartnerPush(supabase, {
    title: `${profile.nickname} 回复了你的今日一句`,
    body: parsed.data.reply.slice(0, 80),
    url: noteDate && noteDate !== dateInShanghai() ? `/calendar/${noteDate}` : "/#daily-note",
    tag: `daily-note-reply-${parsed.data.noteId}`,
  });
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/calendar/[date]", "page");
  redirect(target(returnTo, "ok", "已经回复 TA 的今日一句啦。"));
}

export async function saveDailyNoteAction(formData: FormData) {
  const { profile } = await requireUser();
  const parsed = z
    .object({ date: z.iso.date(), content: z.string().trim().min(1).max(240) })
    .safeParse({
      date: formData.get("date"),
      content: formData.get("content"),
    });
  const returnTo = safeReturnTo(formData.get("return_to"), "/");
  if (!parsed.success)
    redirect(target(returnTo, "error", "今日一句需要是 1～240 个字。"));
  if (parsed.data.date > dateInShanghai())
    redirect(target(returnTo, "error", "不能填写未来日期。"));
  const supabase = await createClient();
  const { error } = await supabase.from("daily_notes").upsert(
    {
      user_id: profile.id,
      note_date: parsed.data.date,
      content: parsed.data.content,
    },
    { onConflict: "user_id,note_date" },
  );
  if (error) redirect(target(returnTo, "error", errorText(error)));
  if (parsed.data.date === dateInShanghai()) {
    schedulePartnerPush(supabase, {
      title: `${profile.nickname} 写下了今日一句`,
      body: parsed.data.content.slice(0, 80),
      url: "/#daily-note",
      tag: "daily-note",
    });
  }
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/calendar/[date]", "page");
  redirect(target(returnTo, "ok", "这句话已经留在今天啦。"));
}

export async function saveCalendarEventAction(formData: FormData) {
  const { profile } = await requireUser();
  const parsed = z
    .object({
      id: z.union([z.literal(""), z.uuid()]).optional(),
      title: z.string().trim().min(1).max(80),
      eventDate: z.iso.date(),
      eventType: z.string().trim().min(1).max(30),
      note: z.string().trim().max(800),
      repeatType: z.enum(["none", "yearly"]),
      isStoryEvent: z.boolean(),
    })
    .safeParse({
      id: formData.get("id") || "",
      title: formData.get("title"),
      eventDate: formData.get("event_date"),
      eventType: formData.get("event_type") || "special",
      note: formData.get("note") || "",
      repeatType: formData.get("repeat_type") || "none",
      isStoryEvent: formData.get("is_story_event") === "on",
    });
  const returnTo = safeReturnTo(formData.get("return_to"), "/calendar");
  if (!parsed.success)
    redirect(target(returnTo, "error", "请检查纪念日标题、日期和备注。"));
  const supabase = await createClient();
  const payload = {
    title: parsed.data.title,
    event_date: parsed.data.eventDate,
    event_type: parsed.data.eventType,
    note: parsed.data.note,
    repeat_type: parsed.data.repeatType,
    is_story_event: parsed.data.isStoryEvent,
  };
  if (parsed.data.id) {
    const { data: existingEvent, error: existingError } = await supabase
      .from("calendar_events")
      .select("created_by")
      .eq("id", parsed.data.id)
      .maybeSingle();
    if (existingError || !existingEvent) {
      redirect(
        target(
          returnTo,
          "error",
          existingError ? errorText(existingError) : "没有找到这个纪念日。",
        ),
      );
    }
    if (profile.role !== "admin" && existingEvent.created_by !== profile.id) {
      redirect(target(returnTo, "error", "你只能修改自己创建的纪念日。"));
    }
  }
  const result = parsed.data.id
    ? await supabase
        .from("calendar_events")
        .update(payload)
        .eq("id", parsed.data.id)
        .select("id")
        .maybeSingle()
    : await supabase
        .from("calendar_events")
        .insert({ ...payload, created_by: profile.id })
        .select("id")
        .single();
  if (result.error)
    redirect(target(returnTo, "error", errorText(result.error)));
  if (!result.data)
    redirect(target(returnTo, "error", "纪念日没有更新，请刷新后再试。"));
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/admin/calendar");
  revalidatePath("/story");
  revalidatePath("/calendar/[date]", "page");
  redirect(
    target(
      returnTo,
      "ok",
      parsed.data.id ? "纪念日已经更新。" : "这个特别的日子已经收藏。",
    ),
  );
}

export async function deleteCalendarEventAction(formData: FormData) {
  const { profile } = await requireUser();
  const id = z.uuid().safeParse(formData.get("event_id"));
  const returnTo = safeReturnTo(formData.get("return_to"), "/calendar");
  if (!id.success) redirect(target(returnTo, "error", "没有找到这个纪念日。"));
  const supabase = await createClient();
  const { data: existingEvent, error: existingError } = await supabase
    .from("calendar_events")
    .select("created_by")
    .eq("id", id.data)
    .maybeSingle();
  if (existingError || !existingEvent) {
    redirect(
      target(
        returnTo,
        "error",
        existingError ? errorText(existingError) : "没有找到这个纪念日。",
      ),
    );
  }
  if (profile.role !== "admin" && existingEvent.created_by !== profile.id) {
    redirect(target(returnTo, "error", "你只能删除自己创建的纪念日。"));
  }
  const { data: deletedEvent, error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  if (error) redirect(target(returnTo, "error", errorText(error)));
  if (!deletedEvent)
    redirect(target(returnTo, "error", "纪念日没有删除，请刷新后再试。"));
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/admin/calendar");
  revalidatePath("/story");
  revalidatePath("/calendar/[date]", "page");
  redirect(target(returnTo, "ok", "这个纪念日已经删除。"));
}

async function uploadLifeImage(file: File, userId: string, folder: string) {
  validateImage(file);
  const supabase = await createClient();
  const path = `${userId}/${folder}/${storageDatePath()}/${crypto.randomUUID()}.${extensionFor(file)}`;
  const { error } = await supabase.storage
    .from("life-images")
    .upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

const memoryPhotoCategories = [
  "daily",
  "date",
  "travel",
  "food",
  "gift",
  "selfie",
  "scenery",
  "special",
  "other",
] as const;

export async function saveMemoryPhotosAction(formData: FormData) {
  const { profile } = await requireUser();
  const parsed = z
    .object({
      photoDate: z.iso.date(),
      caption: z.string().trim().max(240),
      category: z.enum(memoryPhotoCategories),
    })
    .safeParse({
      photoDate: formData.get("photo_date"),
      caption: formData.get("caption") || "",
      category: formData.get("category") || "daily",
    });
  const returnTo = parsed.success && formData.get("return_to") !== "/memories"
    ? `/calendar/${parsed.data.photoDate}`
    : "/memories";
  if (!parsed.success || parsed.data.photoDate > dateInShanghai()) {
    redirect(target(returnTo, "error", "请检查照片日期、分类和说明。"));
  }

  const files = formData
    .getAll("images")
    .filter((item): item is File => item instanceof File && item.size > 0);
  if (files.reduce((sum, item) => sum + item.size, 0) > 4 * 1024 * 1024) {
    redirect(target(returnTo, "error", "这组照片超过 4 MB，请分两次上传。"));
  }
  if (files.length < 1 || files.length > 9) {
    redirect(target(returnTo, "error", "每次请选择 1～9 张生活照片。"));
  }

  const supabase = await createClient();
  const { count: existingCount, error: countError } = await supabase
    .from("memory_photos")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .eq("photo_date", parsed.data.photoDate)
    .is("deleted_at", null);
  if (countError) {
    redirect(target(returnTo, "error", errorText(countError)));
  }
  if ((existingCount ?? 0) + files.length > 9) {
    redirect(
      target(
        returnTo,
        "error",
        `这一天最多保存 9 张生活照片，你还可以添加 ${Math.max(0, 9 - (existingCount ?? 0))} 张。`,
      ),
    );
  }
  const uploadedPaths: string[] = [];
  try {
    for (const file of files) {
      validateImage(file);
      uploadedPaths.push(await uploadLifeImage(file, profile.id, "memories"));
    }
    const { error } = await supabase.from("memory_photos").insert(
      uploadedPaths.map((imageUrl) => ({
        user_id: profile.id,
        photo_date: parsed.data.photoDate,
        image_url: imageUrl,
        caption: parsed.data.caption,
        category: parsed.data.category as MemoryPhotoCategory,
      })),
    );
    if (error) throw error;
  } catch (error) {
    if (uploadedPaths.length) {
      await supabase.storage.from("life-images").remove(uploadedPaths);
    }
    redirect(target(returnTo, "error", errorText(error)));
  }

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/memories");
  revalidatePath("/story");
  revalidatePath("/calendar/[date]", "page");
  redirect(target(returnTo, "ok", `${files.length} 张照片已经放进这一天啦。`));
}

export async function deleteMemoryPhotoAction(formData: FormData) {
  const { profile } = await requireUser();
  const parsed = z.object({ id: z.uuid(), date: z.iso.date() }).safeParse({
    id: formData.get("photo_id"),
    date: formData.get("photo_date"),
  });
  const returnTo = parsed.success
    ? `/calendar/${parsed.data.date}`
    : "/memories";
  if (!parsed.success) {
    redirect(target(returnTo, "error", "没有找到这张生活照片。"));
  }
  const supabase = await createClient();
  const { data: photo } = await supabase
    .from("memory_photos")
    .select("id")
    .eq("id", parsed.data.id)
    .eq("user_id", profile.id)
    .maybeSingle();
  if (!photo) redirect(target(returnTo, "error", "你只能删除自己上传的照片。"));
  const { error } = await supabase
    .from("memory_photos")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("user_id", profile.id);
  if (error) redirect(target(returnTo, "error", errorText(error)));
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/memories");
  revalidatePath("/story");
  revalidatePath("/profile/recently-deleted");
  revalidatePath("/calendar/[date]", "page");
  redirect(target(returnTo, "ok", "这张照片已移到最近删除，可在 30 天内恢复。"));
}

export async function saveWishAction(formData: FormData) {
  const { profile } = await requireUser();
  const parsed = z
    .object({
      id: z.union([z.literal(""), z.uuid()]).optional(),
      title: z.string().trim().min(1).max(100),
      description: z.string().trim().max(800),
      category: z.enum([
        "food",
        "travel",
        "gift",
        "activity",
        "movie",
        "other",
      ]),
      status: z.enum(["active", "completed", "archived"]),
    })
    .safeParse({
      id: formData.get("id") || "",
      title: formData.get("title"),
      description: formData.get("description") || "",
      category: formData.get("category") || "other",
      status: formData.get("status") || "active",
    });
  if (!parsed.success)
    redirect(target("/wishes", "error", "请检查愿望名称和内容。"));
  const supabase = await createClient();
  let uploadedImage: string | null = null;
  let stampedWish = "";
  const file = formData.get("image");
  try {
    const previousImage = await currentImage(supabase, "wishes", parsed.data.id);
    if (file instanceof File && file.size > 0) {
      const imageUrl = await uploadLifeImage(file, profile.id, "wishes");
      uploadedImage = imageUrl;
    }
    const payload = {
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category as WishCategory,
      status: parsed.data.status as WishStatus,
      ...(uploadedImage && { image_url: uploadedImage }),
    };
    const completed = parsed.data.status === "completed";
    const id = parsed.data.id || crypto.randomUUID();
    const timestamp = completed ? new Date().toISOString() : null;
    if (parsed.data.id && completed) {
      const change = await supabase.from("wishes").update({ ...payload, completed_at: timestamp })
        .eq("id", id).neq("status", "completed").select("id").maybeSingle();
      if (change.error) throw change.error;
      if (change.data) stampedWish = id;
      else {
        // Editing a finished wish must keep the date originally printed on its stamp.
        const edit = await supabase.from("wishes").update(payload).eq("id", id).eq("status", "completed").select("id").single();
        if (edit.error) throw edit.error;
      }
    } else {
      const row = { ...payload, completed_at: timestamp };
      const change = parsed.data.id
        ? await supabase.from("wishes").update(row).eq("id", id).select("id").single()
        : await supabase.from("wishes").insert({ ...row, id, user_id: profile.id });
      if (change.error) throw change.error;
      if (completed) stampedWish = id;
    }
    if (uploadedImage && previousImage && previousImage !== uploadedImage) {
      await removeImage(supabase, "life-images", previousImage);
    }
    if (!parsed.data.id || stampedWish) {
      schedulePartnerPush(supabase, {
        title: stampedWish
          ? `${profile.nickname} 标记了一个心愿已实现 ❤️`
          : `${profile.nickname} 许下了一个新心愿 ✨`,
        body: parsed.data.title.slice(0, 80),
        url: "/wishes",
        tag: stampedWish ? `wish-done-${stampedWish}` : "wish-new",
      });
    }
  } catch (error) {
    if (uploadedImage) {
      await removeImage(supabase, "life-images", uploadedImage);
    }
    redirect(target("/wishes", "error", errorText(error)));
  }
  revalidatePath("/");
  revalidatePath("/wishes");
  revalidatePath("/admin/wishes");
  revalidatePath("/story");
  redirect(
    target(
      stampedWish ? `/wishes?stamp=${stampedWish}` : "/wishes",
      "ok",
      parsed.data.status === "completed"
        ? "愿望实现啦 ❤️"
        : "愿望已经收进清单。",
    ) + (stampedWish ? `#wish-${stampedWish}` : ""),
  );
}

export async function deleteWishAction(formData: FormData) {
  const { profile } = await requireUser();
  const id = z.uuid().safeParse(formData.get("wish_id"));
  if (!id.success) redirect(target("/wishes", "error", "没有找到这个愿望。"));
  const supabase = await createClient();
  let deletion = supabase.from("wishes").delete().eq("id", id.data);
  if (profile.role !== "admin") deletion = deletion.eq("user_id", profile.id);
  const { data: deleted, error } = await deletion.select("image_url").single();
  if (error) redirect(target("/wishes", "error", errorText(error)));
  if (deleted?.image_url) await removeImage(supabase, "life-images", deleted.image_url);
  revalidatePath("/");
  revalidatePath("/story");
  revalidatePath("/admin/wishes");
  revalidatePath("/wishes");
  redirect(target("/wishes", "ok", "愿望已经移出清单。"));
}

export async function updateWishAdminMetaAction(formData: FormData) {
  const { profile } = await requireAdmin();
  const parsed = z
    .object({
      wishId: z.uuid(),
      status: z.enum(["not_started", "preparing", "ready"]),
      note: z.string().trim().max(800),
    })
    .safeParse({
      wishId: formData.get("wish_id"),
      status: formData.get("status"),
      note: formData.get("secret_note") || "",
    });
  if (!parsed.success)
    redirect(target("/admin/wishes", "error", "请检查秘密准备状态和备注。"));
  const supabase = await createClient();
  const { error } = await supabase.from("wish_admin_meta").upsert({
    wish_id: parsed.data.wishId,
    status: parsed.data.status,
    secret_note: parsed.data.note,
    updated_by: profile.id,
  });
  if (error) redirect(target("/admin/wishes", "error", errorText(error)));
  redirect(
    target("/admin/wishes", "ok", "秘密准备状态已经保存，她看不到这里的内容。"),
  );
}

export async function adminCompleteWishAction(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().safeParse(formData.get("wish_id"));
  if (!id.success)
    redirect(target("/admin/wishes", "error", "没有找到这个愿望。"));
  const supabase = await createClient();
  const { error, data: completed } = await supabase
    .from("wishes")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", id.data).neq("status", "completed").select("id").maybeSingle();
  if (error) redirect(target("/admin/wishes", "error", errorText(error)));
  revalidatePath("/wishes");
  redirect(
    target(
      completed ? `/admin/wishes?stamp=${id.data}` : "/admin/wishes",
      "ok",
      "愿望已公开标记为实现，她会看到『愿望实现啦』。",
    ) + (completed ? `#wish-${id.data}` : ""),
  );
}

export async function saveRelationshipAction(formData: FormData) {
  const { profile } = await requireAdmin();
  const optionalProfileId = z.union([z.literal(""), z.uuid()]);
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(30),
      startDate: z.iso.date(),
      partnerAId: optionalProfileId,
      partnerBId: optionalProfileId,
    })
    .safeParse({
      title: formData.get("relationship_title"),
      startDate: formData.get("relationship_start_date"),
      partnerAId: formData.get("partner_a_id") || "",
      partnerBId: formData.get("partner_b_id") || "",
    });
  if (!parsed.success)
    redirect(target("/admin/settings", "error", "请填写关系标题和开始日期。"));
  if (
    parsed.data.partnerAId &&
    parsed.data.partnerAId === parsed.data.partnerBId
  ) {
    redirect(
      target("/admin/settings", "error", "关系双方不能选择同一个账号。"),
    );
  }
  const supabase = await createClient();
  const { error } = await supabase.from("relationship_settings").upsert({
    id: true,
    title: parsed.data.title,
    start_date: parsed.data.startDate,
    partner_a_id: parsed.data.partnerAId || null,
    partner_b_id: parsed.data.partnerBId || null,
    updated_by: profile.id,
  });
  if (error) redirect(target("/admin/settings", "error", errorText(error)));
  revalidatePath("/", "layout");
  redirect(target("/admin/settings", "ok", "我们的纪念日设置已经更新。"));
}

export async function prepareMysteryOrderAction(formData: FormData) {
  await requireAdmin();
  const parsed = z
    .object({
      orderId: z.uuid(),
      title: z.string().trim().min(1).max(100),
      content: z.string().trim().min(1).max(1000),
      message: z.string().trim().max(800),
    })
    .safeParse({
      orderId: formData.get("order_id"),
      title: formData.get("surprise_title"),
      content: formData.get("surprise_content"),
      message: formData.get("admin_message") || "",
    });
  if (!parsed.success)
    redirect(target("/admin/orders", "error", "请填写惊喜名称和真实内容。"));
  const orderTarget = `/admin/orders/${parsed.data.orderId}`;
  const supabase = await createClient();
  const { error } = await supabase.rpc("prepare_mystery_order", {
    p_order_id: parsed.data.orderId,
    p_surprise_title: parsed.data.title,
    p_surprise_content: parsed.data.content,
    p_admin_message: parsed.data.message,
    p_reveal_image_url: null,
  });
  if (error) redirect(target(orderTarget, "error", errorText(error)));
  revalidatePath("/orders", "layout");
  revalidatePath(orderTarget);
  redirect(
    target(orderTarget, "ok", "惊喜准备好了，她现在可以亲手揭晓。"),
  );
}

export async function revealMysteryOrderAction(formData: FormData) {
  await requireUser();
  const id = z.uuid().safeParse(formData.get("order_id"));
  if (!id.success)
    redirect(target("/orders", "error", "没有找到这个惊喜订单。"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("reveal_mystery_order", {
    p_order_id: id.data,
  });
  if (error) redirect(target(`/orders/${id.data}`, "error", errorText(error)));
  revalidatePath(`/orders/${id.data}`);
  redirect(target(`/orders/${id.data}`, "ok", "惊喜揭晓啦 ❤️"));
}

export async function savePlaceAction(formData: FormData) {
  const { profile } = await requireUser();
  const parsed = z
    .object({
      id: z.union([z.literal(""), z.uuid()]).optional(),
      title: z.string().trim().min(1).max(100),
      placeName: z.string().trim().min(1).max(120),
      visitDate: z.iso.date(),
      description: z.string().trim().max(1000),
      placeType: z.string().trim().min(1).max(30),
      latitude: z.union([z.literal(""), z.coerce.number().min(-90).max(90)]),
      longitude: z.union([z.literal(""), z.coerce.number().min(-180).max(180)]),
    })
    .safeParse({
      id: formData.get("id") || "",
      title: formData.get("title"),
      placeName: formData.get("place_name"),
      visitDate: formData.get("visit_date"),
      description: formData.get("description") || "",
      placeType: formData.get("place_type") || "other",
      latitude: formData.get("latitude") || "",
      longitude: formData.get("longitude") || "",
    });
  if (!parsed.success)
    redirect(target("/places", "error", "请检查地点名称、日期和经纬度。"));
  const supabase = await createClient();
  let uploadedImage: string | null = null;
  const file = formData.get("image");
  try {
    const previousImage = await currentImage(supabase, "places", parsed.data.id);
    if (file instanceof File && file.size > 0) {
      const imageUrl = await uploadLifeImage(file, profile.id, "places");
      uploadedImage = imageUrl;
    }
    const payload = {
      title: parsed.data.title,
      place_name: parsed.data.placeName,
      visit_date: parsed.data.visitDate,
      description: parsed.data.description,
      place_type: parsed.data.placeType,
      latitude: parsed.data.latitude === "" ? null : parsed.data.latitude,
      longitude: parsed.data.longitude === "" ? null : parsed.data.longitude,
      ...(uploadedImage && { image_url: uploadedImage }),
    };
    const result = parsed.data.id
      ? await supabase.from("places").update(payload).eq("id", parsed.data.id).select("id").single()
      : await supabase.from("places").insert({ ...payload, created_by: profile.id });
    if (result.error) throw result.error;
    if (uploadedImage && previousImage && previousImage !== uploadedImage) {
      await removeImage(supabase, "life-images", previousImage);
    }
  } catch (error) {
    if (uploadedImage) {
      await removeImage(supabase, "life-images", uploadedImage);
    }
    redirect(target("/places", "error", errorText(error)));
  }
  revalidatePath("/places");
  revalidatePath("/");
  revalidatePath("/story");
  revalidatePath("/admin/places");
  redirect(target("/places", "ok", "这个地方已经留在我们的足迹里。"));
}

export async function deletePlaceAction(formData: FormData) {
  const { profile } = await requireUser();
  const id = z.uuid().safeParse(formData.get("place_id"));
  if (!id.success) redirect(target("/places", "error", "没有找到这个足迹。"));
  const supabase = await createClient();
  // Keep the image until permanent deletion so a restored place remains intact.
  let deletion = supabase.from("places").update({ deleted_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", id.data).is("deleted_at", null);
  if (profile.role !== "admin") deletion = deletion.eq("created_by", profile.id);
  const { count, error } = await deletion;
  if (error) redirect(target("/places", "error", errorText(error)));
  if (count !== 1) redirect(target("/places", "error", "足迹不存在或无权删除。"));
  revalidatePath("/profile/recently-deleted");
  revalidatePath("/places");
  revalidatePath("/");
  revalidatePath("/story");
  revalidatePath("/admin/places");
  redirect(target("/places", "ok", "这条足迹已移到最近删除，可在 30 天内恢复。"));
}

export async function updateStorageWarningAction(formData: FormData) {
  await requireAdmin();
  const warningMb = z.coerce.number().int().min(50).max(100000).safeParse(formData.get("warning_mb"));
  if (!warningMb.success) redirect(target("/admin/settings", "error", "提醒阈值需要是 50～100000 MB。") + "#storage");
  const supabase = await createClient();
  const { error } = await supabase.from("system_settings").update({ value: warningMb.data }).eq("key", "warning_storage_mb");
  if (error) redirect(target("/admin/settings", "error", errorText(error)) + "#storage");
  revalidatePath("/admin/settings");
  redirect(target("/admin/settings", "ok", "存储提醒阈值已更新。") + "#storage");
}

export async function cleanupOrphanStorageAction(formData: FormData) {
  await requireAdmin();
  if (formData.get("confirmation") !== "DELETE_ORPHANS") redirect(target("/admin/settings", "error", "请先确认清理操作。") + "#storage");
  let result;
  try {
    result = await deleteConfirmedOrphans(new Set(formData.getAll("candidate").map(String)));
  } catch (error) {
    redirect(target("/admin/settings", "error", errorText(error)) + "#storage");
  }
  revalidatePath("/admin/settings");
  redirect(target("/admin/settings", result.failed ? "error" : "ok", `已清理 ${result.removed} 个，跳过 ${result.skipped} 个，未确认 ${result.failed} 个。`) + "#storage");
}

export async function cleanupExpiredTrashAction(formData: FormData) {
  await requireAdmin();
  if (formData.get("confirmation") !== "DELETE_EXPIRED_TRASH") redirect(target("/admin/settings", "error", "请先确认清理操作。") + "#storage");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("purge_expired_house_trash");
  if (error || !data) redirect(target("/admin/settings", "error", "清理失败，请核对数据库迁移。") + "#storage");
  let failed = 0;
  for (const [bucket, paths] of [["life-images", data.life], ["report-images", data.reports]] as const) {
    for (let i = 0; i < paths.length; i += 100) {
      const batch = paths.slice(i, i + 100);
      try {
        const result = await supabase.storage.from(bucket).remove(batch);
        failed += batch.length - (result.data?.length ?? 0);
      } catch { failed += batch.length; }
    }
  }
  revalidatePath("/admin/settings");
  revalidatePath("/profile/recently-deleted");
  redirect(target("/admin/settings", failed ? "error" : "ok",
    `已清理 ${data.count} 条过期记录。` + (failed ? `${failed} 个文件未确认删除，请稍后复查孤立文件。` : "")) + "#storage");
}

export async function restoreDeletedItemAction(formData: FormData) {
  const { profile } = await requireUser();
  const id = z.uuid().safeParse(formData.get("id"));
  const type = formData.get("type");
  if (!id.success || (type !== "memory" && type !== "place" && type !== "report")) {
    redirect(target("/profile/recently-deleted", "error", "没有找到这条记录。"));
  }
  const supabase = await createClient();
  const query = type === "memory"
    ? supabase.from("memory_photos").update({ deleted_at: null }).eq("id", id.data).eq("user_id", profile.id)
    : type === "place"
      ? supabase.from("places").update({ deleted_at: null }).eq("id", id.data).eq("created_by", profile.id)
      : supabase.from("couple_reports").update({ deleted_at: null }).eq("id", id.data).eq("user_id", profile.id);
  const { error } = await query;
  if (error) redirect(target("/profile/recently-deleted", "error", errorText(error)));
  revalidatePath("/");
  revalidatePath("/profile/recently-deleted");
  revalidatePath("/report");
  revalidatePath("/places");
  revalidatePath("/memories");
  revalidatePath("/calendar");
  revalidatePath("/story");
  revalidatePath("/calendar/[date]", "page");
  redirect(target("/profile/recently-deleted", "ok", "已经恢复到原来的位置。"));
}

export async function permanentlyDeleteItemAction(formData: FormData) {
  const { profile } = await requireUser();
  const id = z.uuid().safeParse(formData.get("id"));
  const type = formData.get("type");
  if (!id.success || (type !== "memory" && type !== "place" && type !== "report")) {
    redirect(target("/profile/recently-deleted", "error", "没有找到这条记录。"));
  }
  const supabase = await createClient();
  const table = type === "memory" ? "memory_photos" : type === "place" ? "places" : "couple_reports";
  const owner = type === "place" ? "created_by" : "user_id";
  const { data: item, error } = await supabase.from(table).delete()
    .eq("id", id.data).eq(owner, profile.id).not("deleted_at", "is", null)
    .select("image_url").single();
  if (error || !item) redirect(target("/profile/recently-deleted", "error", "没有找到可永久删除的记录。"));
  const bucket = type === "report" ? "report-images" : "life-images";
  if (item.image_url) {
    const removal = await supabase.storage.from(bucket).remove([item.image_url]);
    if (removal.error || !removal.data?.length)
      redirect(target("/profile/recently-deleted", "error", "记录已删除，但照片未确认清除，请联系管理员检查孤立文件。"));
  }
  revalidatePath("/profile/recently-deleted");
  revalidatePath("/admin/storage");
  redirect(target("/profile/recently-deleted", "ok", "记录和对应照片已永久删除。"));
}

export type SubmitReportState = {
  ok: boolean;
  message: string;
  reward?: number;
  todayTotal?: number;
  reportId?: string;
  receipt?: string;
} | null;

const reportTagEnum = z.enum(["eating", "home", "work", "outside", "commute", "sleep", "other"]);

async function reverseGeocodeAmap(lat: number, lng: number): Promise<string | null> {
  const key = process.env.AMAP_WEB_SERVICE_KEY?.trim();
  if (!key) return null;
  try {
    const url = `https://restapi.amap.com/v3/geocode/regeo?key=${encodeURIComponent(key)}&location=${lng.toFixed(6)},${lat.toFixed(6)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json()) as { status?: string; regeocode?: { formatted_address?: unknown } };
    if (json.status === "1" && typeof json.regeocode?.formatted_address === "string") {
      const cleaned = json.regeocode.formatted_address.trim();
      return cleaned ? cleaned.slice(0, 200) : null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function submitReportAction(
  _prevState: SubmitReportState,
  formData: FormData,
): Promise<SubmitReportState> {
  const { profile } = await requireUser();
  const file = formData.get("image");
  const parsed = z
    .object({
      latitude: z.string().trim().min(1).pipe(z.coerce.number<string>().min(-90).max(90)).nullable(),
      longitude: z.string().trim().min(1).pipe(z.coerce.number<string>().min(-180).max(180)).nullable(),
      manual_address: z.string().trim().max(200),
      accuracy: z.preprocess(
        (v) => (v === "" || v === null || v === undefined ? undefined : v),
        z.coerce.number().min(0).max(100000).optional(),
      ),
      note: z.string().trim().max(140).optional().default(""),
      tag: reportTagEnum.optional().default("other"),
      request_id: z.uuid(),
    })
    .safeParse({
      manual_address: formData.get("manual_address") ?? "",
      latitude: formData.get("latitude"),
      longitude: formData.get("longitude"),
      accuracy: formData.get("accuracy"),
      note: formData.get("note") ?? "",
      tag: formData.get("tag") || "other",
      request_id: formData.get("request_id"),
    });

  if (!parsed.success) {
    return { ok: false, message: "请检查地点、照片和备注。" };
  }
  const { latitude, longitude, manual_address: manualAddress } = parsed.data;
  if ((latitude === null) !== (longitude === null) || (latitude === null && !manualAddress)) {
    return { ok: false, message: "请重新定位或手动填写地点。" };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "请先拍一张照片再报备。" };
  }

  const supabase = await createClient();
  const bucket = supabase.storage.from("report-images");
  let pendingPath: string | null = null;
  let rpcStarted = false;
  try {
    validateImage(file);
    const gcj = latitude !== null && longitude !== null ? wgs84ToGcj02(latitude, longitude) : null;
    const path = `${profile.id}/${storageDatePath()}/${crypto.randomUUID()}.${extensionFor(file)}`;

    pendingPath = path;
    const [address, uploadResult] = await Promise.all([
      gcj ? reverseGeocodeAmap(gcj.lat, gcj.lng) : manualAddress,
      bucket.upload(path, file, {
        contentType: file.type,
        upsert: false,
        cacheControl: "60",
      }),
    ]);

    if (uploadResult.error) throw uploadResult.error;
    rpcStarted = true;

    const { data, error } = await supabase.rpc("submit_report", {
      p_image_url: path,
      p_latitude: gcj?.lat ?? null,
      p_longitude: gcj?.lng ?? null,
      p_accuracy: gcj ? parsed.data.accuracy ?? null : null,
      p_address: address,
      p_note: parsed.data.note || null,
      p_tag: parsed.data.tag as ReportTag,
      p_request_id: parsed.data.request_id,
    });
    if (error) throw error;

    const payload = (data ?? {}) as { id?: string; reward?: number; today_total?: number; replayed?: boolean };
    if (!payload.id) throw new Error("REPORT_RESULT_UNKNOWN");
    if (payload.replayed === false) pendingPath = null;
    const reward = Number(payload.reward ?? 0);
    const todayTotal = Number(payload.today_total ?? 0);

    revalidatePath("/report");
    revalidatePath("/memories");
    revalidatePath("/calendar/[date]", "page");
    revalidatePath("/");
    revalidatePath("/wallet");

    if (payload.replayed !== true) {
      schedulePartnerPush(supabase, {
        title: `${profile.nickname} 刚刚向你报备啦`,
        body: parsed.data.note || address || "拍了一张此刻的照片，点开看看～",
        url: "/report",
        tag: "couple-report",
      });
    }

    return {
      ok: true,
      reward,
      todayTotal,
      reportId: payload.id,
      receipt: parsed.data.request_id,
      message:
        reward > 0
          ? `报备成功！获得 +${reward} 枚奶龙币`
          : profile.role === "admin" ? "报备成功，管理员不参与奖励。" : "报备成功！今日报备奖励已满",
    };
  } catch (error) {
    return { ok: false, message: errorText(error) };
  } finally {
    // A timeout can follow a committed RPC. Only discard a confirmed unused upload.
    if (pendingPath) {
      try {
        const lookup = rpcStarted
          ? await supabase.from("couple_reports").select("id").eq("image_url", pendingPath).limit(1)
          : { data: [], error: null };
        if (!lookup.error && lookup.data?.length === 0) {
          const { error } = await bucket.remove([pendingPath]);
          if (error) console.warn("Report upload cleanup deferred");
        }
      } catch {
        console.warn("Report upload cleanup deferred");
      }
    }
  }
}

export async function deleteReportAction(formData: FormData) {
  const { profile } = await requireUser();
  const id = z.uuid().safeParse(formData.get("report_id"));
  if (!id.success) redirect(target("/report", "error", "没有找到这条报备。"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("couple_reports")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", profile.id);
  if (error) redirect(target("/report", "error", errorText(error)));
  revalidatePath("/report");
  revalidatePath("/memories");
  revalidatePath("/calendar/[date]", "page");
  revalidatePath("/");
  revalidatePath("/profile/recently-deleted");
  redirect(target("/report", "ok", "这条报备已移入最近删除，30 天内可恢复。"));
}

const reportReactionEmojis = ["received", "hug", "pat", "eat", "safe", "heart"] as const;

export async function reactToReportAction(formData: FormData) {
  const { profile } = await requireUser();
  const returnTo = safeReturnTo(formData.get("return_to"), "/report");
  const parsed = z
    .object({
      reportId: z.uuid(),
      emoji: z.union([z.literal(""), z.enum(reportReactionEmojis)]),
      comment: z.string().trim().max(100).optional().default(""),
    })
    .safeParse({
      reportId: formData.get("report_id"),
      emoji: formData.get("emoji") ?? "",
      comment: formData.get("comment") ?? "",
    });
  if (!parsed.success) {
    redirect(target(returnTo, "error", "贴贴或回复格式不正确。"));
  }
  const fromReplyBox = formData.get("from_reply_box") === "1";
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_report_reaction", {
    p_report_id: parsed.data.reportId,
    p_emoji: parsed.data.emoji || null,
    p_comment: parsed.data.comment || null,
    p_keep_comment: !fromReplyBox,
  });
  if (error) redirect(target(returnTo, "error", errorText(error)));

  if (parsed.data.emoji) {
    const { data: reportRow } = await supabase
      .from("couple_reports")
      .select("user_id")
      .eq("id", parsed.data.reportId)
      .maybeSingle();
    const authorId = (reportRow as { user_id?: string } | null)?.user_id;
    if (authorId && authorId !== profile.id) {
      const meta = REPORT_REACTION_MAP[parsed.data.emoji as ReportReactionEmoji];
      schedulePartnerPush(supabase, {
        title: `${profile.nickname} 给你的报备点了「${meta.label} ${meta.emoji}」`,
        body: parsed.data.comment || `${meta.emoji} ${meta.label}`,
        url: "/report#reports",
        tag: `report-react-${parsed.data.reportId}`,
      });
    }
  }
  revalidatePath("/report");
  revalidatePath("/calendar/[date]", "page");
  redirect(target(returnTo, "ok", parsed.data.emoji ? "互动已送达 ❤️" : "已取消贴纸回应。"));
}

export async function savePushSubscriptionAction(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}): Promise<{ ok: boolean; message: string }> {
  const { profile } = await requireUser();
  if (!isPushChannelConfigured()) {
    return { ok: false, message: "服务端尚未配置推送密封密钥。" };
  }
  if (!isAllowedWebPushEndpoint(input.endpoint)) {
    return { ok: false, message: "不支持的浏览器推送服务地址。" };
  }
  const parsed = z
    .object({
      endpoint: z.string().max(1000),
      p256dh: z.string().min(16).max(256),
      auth: z.string().min(8).max(128),
      userAgent: z.string().max(300).optional(),
    })
    .safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "推送订阅凭证不完整。" };
  }
  const endpointHash = hashPushEndpoint(parsed.data.endpoint);
  const sealedTarget = sealPushValue(
    JSON.stringify({
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.p256dh,
      auth: parsed.data.auth,
    }),
    `push-sub:${profile.id}`,
  );
  const { tokenHash } = derivePushPruneToken(endpointHash, profile.id);
  const claim = derivePushClaimToken(parsed.data.endpoint);
  const supabase = await createClient();
  const { error } = await supabase.rpc("register_push_subscription", {
    p_endpoint_hash: endpointHash,
    p_sealed_target: sealedTarget,
    p_prune_token_hash: tokenHash,
    p_claim_token_hash: claim.tokenHash,
    p_claim_token: claim.token,
    p_user_agent: parsed.data.userAgent ?? null,
  });
  if (error) return { ok: false, message: errorText(error) };
  revalidatePath("/profile");
  return { ok: true, message: "已开启本设备桌面推送提醒。" };
}

export async function syncDevicePushOwnerAction(
  endpoint: string,
): Promise<{ status: "owned" | "evicted" | "unregistered" }> {
  await requireUser();
  if (!isPushChannelConfigured() || !isAllowedWebPushEndpoint(endpoint)) {
    return { status: "unregistered" };
  }
  const endpointHash = hashPushEndpoint(endpoint);
  const claim = derivePushClaimToken(endpoint);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sync_device_push_owner", {
    p_endpoint_hash: endpointHash,
    p_claim_token: claim.token,
  });
  if (error || (data !== "owned" && data !== "evicted")) {
    return { status: "unregistered" };
  }
  return { status: data };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<{ ok: boolean; message?: string }> {
  const { profile } = await requireUser();
  const endpointHash = hashPushEndpoint(endpoint);
  const supabase = await createClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", profile.id)
    .eq("endpoint_hash", endpointHash);
  if (error) return { ok: false, message: errorText(error) };
  revalidatePath("/profile");
  return { ok: true };
}

export async function saveBarkChannelAction(formData: FormData) {
  const { profile } = await requireUser();
  const raw = String(formData.get("bark_url") ?? "").trim();
  const normalized = normalizeBarkUrl(raw);
  if (raw && !normalized) {
    redirect(
      target(
        "/profile",
        "error",
        "请填写官方 HTTPS Bark 推送地址（https://api.day.app/你的设备码）。",
      ),
    );
  }
  if (normalized && !isPushChannelConfigured()) {
    redirect(target("/profile", "error", "服务端尚未配置 PUSH_SEAL_SECRET 或 VAPID_PRIVATE_KEY。"));
  }
  const sealedBark = normalized ? sealPushValue(normalized, `bark-url:${profile.id}`) : null;
  const barkHint = normalized ? maskBarkUrl(normalized) : null;
  const supabase = await createClient();
  const { error } = await supabase.from("user_notification_channels").upsert({
    user_id: profile.id,
    sealed_bark_url: sealedBark,
    bark_hint: barkHint,
    enabled: Boolean(sealedBark),
    updated_at: new Date().toISOString(),
  });
  if (error) redirect(target("/profile", "error", errorText(error)));
  revalidatePath("/profile");
  redirect(
    target(
      "/profile",
      "ok",
      normalized ? "离线推送通道已加密保存，TA 发报备或留言时会提醒你。" : "已关闭 Bark 离线推送。",
    ),
  );
}
