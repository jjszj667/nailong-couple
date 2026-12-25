"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { ExternalLink, Map, MapPin, MessageCircleHeart, Send, Trash2 } from "lucide-react";
import { deleteReportAction, reactToReportAction } from "@/app/actions";
import { hasAmapClientKey, ReportMap } from "@/components/report/report-map";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { EmptyState } from "@/components/ui/empty-state";
import { MediaImage } from "@/components/ui/media-image";
import { amapMarkerUrl } from "@/lib/geo";
import { getReportTagMeta, REPORT_REACTIONS, REPORT_REACTION_MAP } from "@/lib/report-tags";
import type { ReportDateGroup, ReportFeedItem } from "@/lib/report-data";
import { cn, formatDate } from "@/lib/utils";

type FilterValue = "all" | "mine" | "partner";

function cardRotation(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return ((Math.abs(hash) % 29) - 14) / 10; // -1.4deg ~ +1.4deg
}

function formatTimeOnly(iso: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function ReportPolaroidCard({
  item,
  index,
  returnTo,
}: {
  item: ReportFeedItem;
  index: number;
  returnTo: string;
}) {
  const [showMap, setShowMap] = useState(false);
  const [showReplyBox, setShowReplyBox] = useState(false);
  const myReaction = item.reactions.find((r) => r.is_mine);
  const tag = getReportTagMeta(item.tag);
  const tilt = cardRotation(item.id);
  const { latitude, longitude } = item;
  const hasCoords = latitude != null && longitude != null;
  const locationLabel =
    item.address || (hasCoords ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` : "未记录地点");

  return (
    <motion.article
      initial={{ opacity: 0, y: 24, filter: "blur(6px)", rotate: tilt }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)", rotate: tilt }}
      whileHover={{ rotate: 0, y: -6, scale: 1.015 }}
      viewport={{ once: true, margin: "-24px" }}
      transition={{
        type: "spring",
        stiffness: 260,
        damping: 22,
        delay: Math.min(index * 0.05, 0.25),
      }}
      className="polaroid-card group relative rounded-[24px] border border-white/90 bg-white/95 p-3 pb-4 shadow-[0_14px_34px_rgba(92,68,32,0.12)] backdrop-blur-md"
    >
      <div className="relative overflow-hidden rounded-[18px] bg-amber-50">
        <MediaImage
          src={item.signed_url}
          alt={`${item.author_name} 的报备照片`}
          className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-extrabold text-brown shadow-sm backdrop-blur-md">
          <span>{tag.emoji}</span>
          <span>{tag.label}</span>
        </span>
        {item.reward > 0 && (
          <span className="absolute right-2.5 top-2.5 rounded-full bg-amber-400/95 px-2.5 py-0.5 text-[11px] font-black text-brown shadow-sm">
            +{item.reward} 币
          </span>
        )}
      </div>

      <div className="mt-3 px-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {item.author_avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.author_avatar}
                alt={item.author_name}
                className="size-6 rounded-full border border-amber-200 object-cover"
              />
            ) : (
              <span className="flex size-6 items-center justify-center rounded-full bg-amber-100 text-[11px] font-black text-nailong-deep">
                {item.author_name.slice(0, 1)}
              </span>
            )}
            <span className="truncate text-sm font-black text-brown">
              {item.author_name}
            </span>
          </div>
          <time dateTime={item.created_at} className="shrink-0 text-xs font-semibold text-muted">
            {formatTimeOnly(item.created_at)}
          </time>
        </div>

        {item.note && (
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-brown">
            {item.note}
          </p>
        )}

        <div className="mt-2.5 flex items-start gap-1.5 text-xs text-muted">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-nailong-deep" />
          <span className="min-w-0 flex-1 break-words leading-5">
            {locationLabel}
            {hasCoords && item.accuracy_m ? `（±${Math.round(item.accuracy_m)}m）` : ""}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {hasCoords && (
            <a
              href={amapMarkerUrl(latitude, longitude, item.address || `${item.author_name}的报备`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/90 px-3 py-1 text-xs font-bold text-nailong-deep hover:bg-amber-100"
            >
              <ExternalLink className="size-3" />
              在地图中打开
            </a>
          )}

          {hasCoords && hasAmapClientKey && (
            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-bold text-brown hover:bg-stone-100"
            >
              <Map className="size-3" />
              {showMap ? "收起小地图" : "展开小地图"}
            </button>
          )}

          {item.is_mine && (
            <form action={deleteReportAction} className="ml-auto">
              <input type="hidden" name="report_id" value={item.id} />
              <ConfirmSubmitButton
                message="这条报备将移入最近删除，30 天内可以恢复。"
                className="min-h-0 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 shadow-none hover:bg-red-100"
              >
                <Trash2 className="size-3" />
                删除
              </ConfirmSubmitButton>
            </form>
          )}
        </div>

        {hasCoords && showMap && (
          <div className="mt-3">
            <ReportMap
              latitude={latitude}
              longitude={longitude}
              label={item.address || `${item.author_name} · ${tag.label}`}
            />
          </div>
        )}

        {/* 报备轻互动：贴贴表情与一句话回复 */}
        <div className="mt-3 border-t border-amber-100/90 pt-2.5">
          {item.reactions.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {item.reactions.map((reaction) => {
                const meta = REPORT_REACTION_MAP[reaction.emoji] ?? REPORT_REACTION_MAP.received;
                return (
                  <div
                    key={`${reaction.report_id}-${reaction.user_id}`}
                    className="inline-flex max-w-full items-center gap-1 rounded-2xl bg-amber-50/90 px-2.5 py-1 text-xs text-brown"
                  >
                    <span>{meta.emoji}</span>
                    <span className="font-bold">{reaction.author_name}</span>
                    <span className="text-muted">· {meta.label}</span>
                    {reaction.comment && (
                      <span className="truncate font-semibold text-brown">“{reaction.comment}”</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {REPORT_REACTIONS.map((preset) => {
              const active = myReaction?.emoji === preset.value;
              return (
                <form key={preset.value} action={reactToReportAction}>
                  <input type="hidden" name="report_id" value={item.id} />
                  <input type="hidden" name="return_to" value={returnTo} />
                  <input type="hidden" name="emoji" value={active ? "" : preset.value} />
                  <button
                    type="submit"
                    title={active ? `取消${preset.label}` : preset.label}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition",
                      active
                        ? "border-amber-400 bg-nailong text-brown shadow-xs"
                        : "border-stone-200/80 bg-stone-50/80 text-muted hover:border-amber-300 hover:text-brown",
                    )}
                  >
                    <span>{preset.emoji}</span>
                    <span>{preset.label}</span>
                  </button>
                </form>
              );
            })}
            <button
              type="button"
              onClick={() => setShowReplyBox((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-stone-200/80 bg-white px-2.5 py-1 text-[11px] font-bold text-muted hover:border-amber-300 hover:text-brown"
            >
              <MessageCircleHeart className="size-3" />
              {myReaction?.comment ? "改回复" : "回一句"}
            </button>
          </div>

          {showReplyBox && (
            <form action={reactToReportAction} className="mt-2 flex items-center gap-1.5">
              <input type="hidden" name="report_id" value={item.id} />
              <input type="hidden" name="return_to" value={returnTo} />
              <input type="hidden" name="from_reply_box" value="1" />
              <input type="hidden" name="emoji" value={myReaction?.emoji ?? "received"} />
              <input
                name="comment"
                maxLength={100}
                defaultValue={myReaction?.comment ?? ""}
                placeholder={myReaction?.comment ? "修改短评（留空保存即可清空短评）" : `回一句给 ${item.author_name}…`}
                className="field min-h-9 flex-1 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-brown px-3 py-1.5 text-xs font-bold text-white"
              >
                <Send className="size-3" />
                {myReaction?.comment ? "保存" : "发送"}
              </button>
            </form>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export function ReportTimeline({
  groups,
  partnerName, page, pages, filter, count,
}: {
  page: number; pages: number; filter: FilterValue; count: number;
  groups: ReportDateGroup[];
  partnerName?: string | null;
}) {
  const href = (value: FilterValue, index = 1) => `/report?filter=${value}&page=${index}#reports`;

  const tabs: Array<{ value: FilterValue; label: string }> = [
    { value: "all", label: "全部" },
    { value: "mine", label: "我" },
    { value: "partner", label: partnerName || "TA" },
  ];

  return (
    <section id="reports" className="scroll-mt-24" aria-label="报备时间线">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <nav
          aria-label="筛选报备人"
          className="inline-flex rounded-full border border-amber-200/80 bg-white/80 p-1 shadow-xs backdrop-blur-md"
        >
          {tabs.map((tab) => {
            const active = filter === tab.value;
            return (
              <Link
                key={tab.value}
                href={href(tab.value)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative isolate max-w-32 truncate rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors",
                  active ? "text-brown" : "text-muted hover:text-brown",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="report-filter-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-nailong shadow-xs"
                  />
                )}
                {tab.label}
              </Link>
            );
          })}
        </nav>
        <p className="text-xs font-semibold text-muted" aria-live="polite">近 14 天 · {count} 条</p>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="还没有报备记录"
          description="可以切换筛选条件，或回到第一页查看。"
        />
      ) : (
        <div className="space-y-7">
          {groups.map((group) => (
            <div key={group.date}>
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-nailong ring-4 ring-amber-100" />
                <h2 className="text-sm font-black text-brown">
                  {formatDate(group.date)}
                </h2>
                <span className="text-xs text-muted">{group.items.length} 条</span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                {group.items.map((item, idx) => (
                  <ReportPolaroidCard key={item.id} item={item} index={idx} returnTo={href(filter, page)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {(pages > 1 || page > 1) && <nav className="mt-6 flex justify-center gap-5 text-sm font-bold" aria-label="报备翻页">
        {page > 1 && <Link href={href(filter, Math.min(page - 1, pages))}>上一页</Link>}
        <span>{page > pages ? "已到末尾" : `${page} / ${pages}`}</span>
        {page < pages && <Link href={href(filter, page + 1)}>下一页</Link>}
      </nav>}
    </section>
  );
}
