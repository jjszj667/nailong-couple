import type { CalendarEvent, MoodValue, RelationshipSettings } from "@/types/database";

const MOOD_LABELS: Record<MoodValue, string> = {
  very_unpleasant: "很难过",
  unpleasant: "难过",
  slightly_unpleasant: "有点低落",
  neutral: "平静",
  slightly_pleasant: "还不错",
  pleasant: "开心",
  very_pleasant: "超级开心",
};

export type PeriodRecapInput = {
  monthPrefix: string; // "YYYY-MM"
  yearPrefix: string;  // "YYYY"
  checkinDates: readonly string[];
  reportDates: readonly string[];
  moods: ReadonlyArray<{ mood_date: string; value: MoodValue }>;
  placeDates: readonly string[];
  completedWishDates: readonly string[];
};

export type PeriodStats = {
  meals: number;
  reports: number;
  places: number;
  wishes: number;
  topMood: string | null;
};

function statsForPrefix(prefix: string, input: PeriodRecapInput): PeriodStats {
  const meals = input.checkinDates.filter((d) => d.startsWith(prefix)).length;
  const reports = input.reportDates.filter((d) => d.startsWith(prefix)).length;
  const places = input.placeDates.filter((d) => d.startsWith(prefix)).length;
  const wishes = input.completedWishDates.filter((d) => d.startsWith(prefix)).length;

  const moodCounts = new Map<MoodValue, number>();
  for (const mood of input.moods) {
    if (!mood.mood_date.startsWith(prefix)) continue;
    moodCounts.set(mood.value, (moodCounts.get(mood.value) ?? 0) + 1);
  }
  let bestMood: MoodValue | null = null;
  let bestCount = 0;
  for (const [val, count] of moodCounts.entries()) {
    if (count > bestCount) {
      bestMood = val;
      bestCount = count;
    }
  }
  const topMood = bestMood ? (MOOD_LABELS[bestMood] ?? null) : null;

  return { meals, reports, places, wishes, topMood };
}

export function summarizeCouplePeriods(input: PeriodRecapInput) {
  return {
    month: statsForPrefix(input.monthPrefix, input),
    year: statsForPrefix(input.yearPrefix, input),
  };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function formatIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, "");
}

function nextDayIcsDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10).replace(/-/g, "");
}

export function formatIcsUtcStamp(now = new Date()): string {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildCoupleCalendarIcs(
  events: ReadonlyArray<Pick<CalendarEvent, "id" | "title" | "event_date" | "note" | "repeat_type">>,
  relationship?: Pick<RelationshipSettings, "title" | "start_date"> | null,
  dtstamp = formatIcsUtcStamp(),
): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//JJ Happy House//Couple Calendar//CN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:JJ的快乐小屋纪念日",
    "X-WR-TIMEZONE:Asia/Shanghai",
  ];

  if (relationship?.start_date && /^\d{4}-\d{2}-\d{2}$/.test(relationship.start_date)) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:relationship-start@jjhome.online`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${formatIcsDate(relationship.start_date)}`,
      `DTEND;VALUE=DATE:${nextDayIcsDate(relationship.start_date)}`,
      "RRULE:FREQ=YEARLY",
      `SUMMARY:${escapeIcsText(`${relationship.title || "在一起"}纪念日 ❤️`)}`,
      `DESCRIPTION:${escapeIcsText(`从 ${relationship.start_date} 开始的故事`)}`,
      "END:VEVENT",
    );
  }

  for (const event of events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.event_date)) continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:event-${event.id}@jjhome.online`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${formatIcsDate(event.event_date)}`,
      `DTEND;VALUE=DATE:${nextDayIcsDate(event.event_date)}`,
      ...(event.repeat_type === "yearly" ? ["RRULE:FREQ=YEARLY"] : []),
      `SUMMARY:${escapeIcsText(event.title)}`,
      ...(event.note ? [`DESCRIPTION:${escapeIcsText(event.note)}`] : []),
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export async function fetchAllExportRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  options?: { pageSize?: number; ignoreError?: (error: unknown) => boolean },
): Promise<T[]> {
  const pageSize = Math.max(1, options?.pageSize ?? 500);
  const all: T[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await fetchPage(offset, offset + pageSize - 1);
    if (error) {
      if (options?.ignoreError?.(error)) return [];
      throw error;
    }
    const batch = data ?? [];
    all.push(...batch);
    if (batch.length < pageSize) break;
  }
  return all;
}
