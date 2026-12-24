"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPinned } from "lucide-react";
import { DynamicIsland } from "@/components/fx/dynamic-island";
import { getReportTagMeta } from "@/lib/report-tags";
import { createClient } from "@/lib/supabase/browser";

type IncomingNotice = {
  id: string;
  tagLabel: string;
  tagEmoji: string;
  note?: string | null;
};

export function ReportRealtime({
  userId,
  partnerName = "TA",
}: {
  userId: string;
  partnerName?: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<IncomingNotice | null>(null);

  useEffect(() => {
    let supabase: ReturnType<typeof createClient>;
    try {
      supabase = createClient();
    } catch {
      return;
    }

    const channel = supabase
      .channel(`couple-reports-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "couple_reports",
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            user_id?: string;
            tag?: string | null;
            note?: string | null;
          };
          if (!row?.user_id || row.user_id === userId) return;
          const meta = getReportTagMeta(row.tag);
          setNotice({
            id: row.id || String(Date.now()),
            tagLabel: meta.label,
            tagEmoji: meta.emoji,
            note: row.note,
          });
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, router]);

  return (
    <DynamicIsland
      open={Boolean(notice)}
      tone="info"
      icon={<MapPinned className="size-4" />}
      title={
        notice
          ? `${partnerName} 刚刚报备：${notice.tagEmoji} ${notice.tagLabel}`
          : ""
      }
      subtitle={notice?.note}
      durationMs={8000}
      onClose={() => setNotice(null)}
      action={
        <Link
          href="/report"
          onClick={() => setNotice(null)}
          className="shrink-0 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-black text-[#462909]"
        >
          查看
        </Link>
      }
    />
  );
}
