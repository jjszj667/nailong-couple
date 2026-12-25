"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { InViewItem, InViewStagger } from "@/components/fx/in-view-stagger";
import { TiltCard } from "@/components/fx/tilt-card";
import { MediaImage } from "@/components/ui/media-image";

export type MorphingMemoryItem = {
  id: string;
  date: string;
  dateLabel: string;
  caption: string;
  signedUrl: string | null;
  ownerName: string;
  sourceLabel: string;
};

export type MorphingMemoryMonth = {
  month: string;
  year: number;
  monthNumber: number;
  items: MorphingMemoryItem[];
};

export function MorphingAlbum({ months }: { months: MorphingMemoryMonth[] }) {
  const flatPhotos = months
    .flatMap((m) => m.items)
    .filter((item): item is MorphingMemoryItem & { signedUrl: string } => Boolean(item.signedUrl));

  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIndex = activeId ? flatPhotos.findIndex((p) => p.id === activeId) : -1;
  const activePhoto = activeIndex >= 0 ? flatPhotos[activeIndex] : null;

  useEffect(() => {
    if (!activePhoto) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveId(null);
      if (event.key === "ArrowLeft" && flatPhotos.length > 1) {
        const prev = (activeIndex - 1 + flatPhotos.length) % flatPhotos.length;
        setActiveId(flatPhotos[prev].id);
      }
      if (event.key === "ArrowRight" && flatPhotos.length > 1) {
        const next = (activeIndex + 1) % flatPhotos.length;
        setActiveId(flatPhotos[next].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePhoto, activeIndex, flatPhotos]);

  function step(delta: number) {
    if (flatPhotos.length < 2 || activeIndex < 0) return;
    const next = (activeIndex + delta + flatPhotos.length) % flatPhotos.length;
    setActiveId(flatPhotos[next].id);
  }

  return (
    <>
      <div className="space-y-9">
        {months.map((group) => (
          <section key={group.month}>
            <div className="mb-3 flex items-center gap-2">
              <CalendarDays className="size-5 text-nailong-deep" />
              <h2 className="text-lg font-black text-brown">
                {group.year} 年 {group.monthNumber} 月
              </h2>
              <span className="text-xs text-muted">本页 {group.items.length} 张</span>
            </div>
            <InViewStagger className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {group.items.map((item) => (
                <InViewItem key={item.id}>
                  <TiltCard maxTilt={5.5} className="soft-card h-full min-w-0 overflow-hidden p-2">
                    <figure data-album-print className="h-full">
                      {item.signedUrl ? (
                        <motion.button
                          type="button"
                          layoutId={`memory-photo-${item.id}`}
                          onClick={() => setActiveId(item.id)}
                          aria-label={`查看大图：${item.caption}`}
                          data-no-ripple="true"
                          className="block w-full overflow-hidden rounded-[1.25rem] focus-visible:outline-2 focus-visible:outline-amber-500"
                        >
                          <MediaImage
                            src={item.signedUrl}
                            alt={item.caption}
                            className="aspect-square w-full rounded-[1.25rem] transition-transform duration-500 hover:scale-[1.04]"
                          />
                        </motion.button>
                      ) : (
                        <MediaImage
                          src={null}
                          alt={item.caption}
                          className="aspect-square w-full rounded-[1.25rem]"
                        />
                      )}
                      <figcaption className="p-2">
                        <p className="line-clamp-2 text-sm font-bold text-brown">
                          {item.caption}
                        </p>
                        <p className="mt-1 text-[11px] text-muted">
                          {item.ownerName} · {item.dateLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          来源：{item.sourceLabel}
                        </p>
                        <Link
                          href={`/calendar/${item.date}`}
                          className="mt-2 inline-flex text-xs font-bold text-nailong-deep"
                        >
                          看看那一天 →
                        </Link>
                      </figcaption>
                    </figure>
                  </TiltCard>
                </InViewItem>
              ))}
            </InViewStagger>
          </section>
        ))}
      </div>

      {typeof document !== "undefined" && createPortal(<AnimatePresence>
        {activePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveId(null)}
            role="dialog"
            aria-modal="true"
            aria-label="回忆大图"
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          >
            <motion.div
              layoutId={`memory-photo-${activePhoto.id}`}
              onClick={(event) => event.stopPropagation()}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-white/25 bg-[#1b150e]/95 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 py-3 text-xs font-semibold text-white/80">
                <a
                  href={activePhoto.signedUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="在新窗口查看原图"
                  className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <ArrowUpRight className="size-4" />
                </a>
                <span>
                  {activeIndex + 1} / {flatPhotos.length}
                </span>
                <button
                  type="button"
                  aria-label="关闭大图"
                  onClick={() => setActiveId(null)}
                  className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black/40 px-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePhoto.signedUrl}
                  alt={activePhoto.caption}
                  className="max-h-[64dvh] w-auto max-w-full rounded-xl object-contain"
                />
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <button
                  type="button"
                  disabled={flatPhotos.length < 2}
                  onClick={() => step(-1)}
                  aria-label="上一张"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-35"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <div className="min-w-0 flex-1 text-center">
                  <p className="truncate text-sm font-bold">{activePhoto.caption}</p>
                  <p className="mt-0.5 text-xs text-white/65">
                    {activePhoto.ownerName} · {activePhoto.dateLabel}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={flatPhotos.length < 2}
                  onClick={() => step(1)}
                  aria-label="下一张"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-35"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </>
  );
}
