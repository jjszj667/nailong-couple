import { requireUser } from "@/lib/auth";
import { buildCoupleCalendarIcs, fetchAllExportRows } from "@/lib/couple-recap";
import { getCoupleContext } from "@/lib/couple-context";
import { isLinkedCoupleMember } from "@/lib/life";
import { createClient } from "@/lib/supabase/server";
import type { CalendarEvent } from "@/types/database";

export async function GET() {
  const { profile } = await requireUser();
  const { relationship } = await getCoupleContext();
  if (!isLinkedCoupleMember(profile.id, relationship)) {
    return new Response("需要先完成情侣账号绑定后才能导出纪念日日历。", {
      status: 403,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const supabase = await createClient();
  let events: Pick<CalendarEvent, "id" | "title" | "event_date" | "note" | "repeat_type">[];
  try {
    events = await fetchAllExportRows((from, to) =>
      supabase
        .from("calendar_events")
        .select("id,title,event_date,note,repeat_type")
        .order("event_date", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    );
  } catch {
    return new Response("读取纪念日数据失败，已中止导出。", {
      status: 500,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const ics = buildCoupleCalendarIcs(events, relationship);

  return new Response(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="couple-anniversaries.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
