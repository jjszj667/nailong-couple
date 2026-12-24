"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { MapPinned, X } from "lucide-react";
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

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex justify-center px-3">
      <AnimatePresence>
        {notice && (
          <motion.div
            key={notice.id}
            initial={{ y: -32, scale: 0.84, opacity: 0, filter: "blur(6px)" }}
            animate={{ y: 0, scale: 1, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -24, scale: 0.88, opacity: 0, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
            role="status"
            className="pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-full border border-white/30 bg-[#2b2114]/92 py-2 pl-3 pr-2 text-white shadow-[0_14px_38px_rgba(24,16,6,0.34)] backdrop-blur-xl"
          >
            <Link
              href="/report"
              onClick={() => setNotice(null)}
              className="flex min-w-0 flex-1 items-center gap-2.5"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ffcf40] to-[#ff8fa3] text-sm text-[#462909]">
                <MapPinned className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-extrabold">
                  {partnerName} 刚刚报备：{notice.tagEmoji} {notice.tagLabel}
                </span>
                {notice.note && (
                  <span className="block truncate text-[11px] text-white/75">
                    {notice.note}
                  </span>
                )}
              </span>
            </Link>
            <button
              type="button"
              aria-label="关闭提醒"
              onClick={() => setNotice(null)}
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
            >
              <X className="size-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
