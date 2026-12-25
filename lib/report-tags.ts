import type { ReportReactionEmoji, ReportTag } from "@/types/database";

export const REPORT_REACTIONS: ReadonlyArray<{
  value: ReportReactionEmoji;
  label: string;
  emoji: string;
}> = [
  { value: "received", label: "收到啦", emoji: "❤️" },
  { value: "hug", label: "贴贴", emoji: "🫂" },
  { value: "pat", label: "摸摸头", emoji: "🥰" },
  { value: "eat", label: "好好吃饭", emoji: "🍚" },
  { value: "safe", label: "注意安全", emoji: "🐾" },
  { value: "heart", label: "想你啦", emoji: "✨" },
];

export const REPORT_REACTION_MAP: Record<
  ReportReactionEmoji,
  { label: string; emoji: string }
> = Object.fromEntries(
  REPORT_REACTIONS.map((item) => [item.value, { label: item.label, emoji: item.emoji }]),
) as Record<ReportReactionEmoji, { label: string; emoji: string }>;

export const REPORT_TAGS: ReadonlyArray<{
  value: ReportTag;
  label: string;
  emoji: string;
}> = [
  { value: "eating", label: "吃饭中", emoji: "🍜" },
  { value: "home", label: "到家了", emoji: "🏠" },
  { value: "work", label: "上班中", emoji: "💼" },
  { value: "outside", label: "在外面", emoji: "🌤️" },
  { value: "commute", label: "在路上", emoji: "🚇" },
  { value: "sleep", label: "准备睡", emoji: "🌙" },
  { value: "other", label: "其他", emoji: "✨" },
];

export const REPORT_TAG_MAP: Record<
  ReportTag,
  { label: string; emoji: string }
> = Object.fromEntries(
  REPORT_TAGS.map((item) => [item.value, { label: item.label, emoji: item.emoji }]),
) as Record<ReportTag, { label: string; emoji: string }>;

export function getReportTagMeta(tag?: string | null) {
  if (tag && tag in REPORT_TAG_MAP) {
    return REPORT_TAG_MAP[tag as ReportTag];
  }
  return REPORT_TAG_MAP.other;
}

/** 检测数据库尚未执行 202612240001_couple_reports.sql 迁移时的缺表/缺桶错误。 */
export function isMissingReportSchemaError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  const message =
    typeof error === "object" && "message" in error
      ? String((error as { message?: unknown }).message ?? "")
      : String(error);
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "42883" ||
    /relation .* does not exist|Could not find the table|Bucket not found/i.test(
      message,
    )
  );
}
