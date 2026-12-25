import { requireUser } from "@/lib/auth";
import { fetchAllExportRows } from "@/lib/couple-recap";
import { getCoupleContext } from "@/lib/couple-context";
import { dateInShanghai, isLinkedCoupleMember } from "@/lib/life";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const { profile } = await requireUser();
  const { relationship, partner, profiles } = await getCoupleContext();
  if (!isLinkedCoupleMember(profile.id, relationship) || !partner) {
    return new Response(
      JSON.stringify({ error: "需要先完成情侣账号绑定后才能导出回忆备份。" }),
      {
        status: 403,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "private, no-store",
        },
      },
    );
  }

  const supabase = await createClient();
  const memberIds = [profile.id, partner.id];

  try {
    const [calendarEvents, moods, dailyNotes, places, wishes, memoryPhotos, coupleReports] =
      await Promise.all([
        fetchAllExportRows((from, to) =>
          supabase
            .from("calendar_events")
            .select("*")
            .order("event_date", { ascending: true })
            .order("id", { ascending: true })
            .range(from, to),
        ),
        fetchAllExportRows((from, to) =>
          supabase
            .from("moods")
            .select("*")
            .in("user_id", memberIds)
            .order("mood_date", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to),
        ),
        fetchAllExportRows((from, to) =>
          supabase
            .from("daily_notes")
            .select("*")
            .in("user_id", memberIds)
            .order("note_date", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to),
        ),
        fetchAllExportRows((from, to) =>
          supabase
            .from("places")
            .select("*")
            .in("created_by", memberIds)
            .is("deleted_at", null)
            .order("visit_date", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to),
        ),
        fetchAllExportRows((from, to) =>
          supabase
            .from("wishes")
            .select("*")
            .in("user_id", memberIds)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to),
        ),
        fetchAllExportRows((from, to) =>
          supabase
            .from("memory_photos")
            .select("id,user_id,photo_date,caption,category,created_at")
            .in("user_id", memberIds)
            .is("deleted_at", null)
            .order("photo_date", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to),
        ),
        fetchAllExportRows((from, to) =>
          supabase
            .from("couple_reports")
            .select("id,user_id,report_date,address,note,tag,created_at")
            .in("user_id", memberIds)
            .is("deleted_at", null)
            .order("report_date", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to),
        ),
      ]);

    const memberNames = Object.fromEntries(
      profiles
        .filter((p) => memberIds.includes(p.id))
        .map((p) => [p.id, p.nickname]),
    );

    const exportPayload = {
      exported_at: new Date().toISOString(),
      members: memberNames,
      relationship: relationship
        ? { title: relationship.title, start_date: relationship.start_date }
        : null,
      calendar_events: calendarEvents,
      moods,
      daily_notes: dailyNotes,
      places,
      wishes,
      memory_photos: memoryPhotos,
      couple_reports: coupleReports,
    };

    const today = dateInShanghai();
    return new Response(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="couple-memories-${today}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: "读取备份数据时出现错误，已中止导出以避免生成残缺备份。" }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "private, no-store",
        },
      },
    );
  }
}
