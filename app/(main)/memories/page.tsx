import { saveMemoryPhotosAction } from "@/app/actions";
import { CollectionEditor } from "@/components/collection-editor";
import { MultiImagePicker } from "@/components/multi-image-picker";
import { Flash } from "@/components/ui/flash";
import { SubmitButton } from "@/components/ui/submit-button";
import { MemoryDateFilter } from "@/components/glass/date-fields";
import { FeatureHero } from "@/components/feature-hero";
import { MorphingAlbum } from "@/components/fx/morphing-album";
import { TextEffect } from "@/components/fx/text-effect";
import Link from "next/link";
import { getMemoriesData } from "@/lib/data";
import { dateInShanghai } from "@/lib/life";
import { formatDate } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "我们的回忆" };

const uploadCategories = [
  ["food", "吃饭"],
  ["daily", "日常"],
  ["travel", "旅行"],
  ["date", "约会"],
  ["gift", "礼物"],
  ["selfie", "自拍"],
  ["scenery", "风景"],
  ["special", "特别"],
  ["other", "其他"],
] as const;

const categories = [
  ["all", "全部"],
  ["report", "报备"],
  ...uploadCategories,
] as const;

export default async function MemoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; category?: string; cursor?: string; ok?: string; error?: string }>;
}) {
  const query = await searchParams;
  const requested = query.category === "life" ? "daily" : query.category;
  const category = categories.find(([value]) => value === requested)?.[0] ?? "all";
  const today = dateInShanghai();
  const data = await getMemoriesData(query.date, category, query.cursor);
  function albumHref(filter: string, cursor?: string) {
    const params = new URLSearchParams({ category: filter });
    if (query.date) params.set("date", query.date);
    if (cursor) params.set("cursor", cursor);
    return `/memories?${params}#album`;
  }
  const months = Array.from(
    new Set(data.items.map((item) => item.date.slice(0, 7))),
  ).map((month) => {
    const [year, monthNumber] = month.split("-").map(Number);
    return {
      month,
      year,
      monthNumber,
      items: data.items
        .filter((item) => item.date.startsWith(month))
        .map((item) => ({
          id: item.id,
          date: item.date,
          dateLabel: formatDate(item.date),
          caption: item.caption,
          signedUrl: item.signedUrl,
          ownerName: item.owner?.nickname ?? "我们",
          sourceLabel:
            item.source === "checkin"
              ? "吃饭签到"
              : item.source === "report"
                ? "情侣报备"
                : "生活照片",
        })),
    };
  });

  return (
    <main data-feature="memories" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="memories"><h1><TextEffect preset="blur">回忆相册</TextEffect></h1>
        <CollectionEditor title="添加照片" key={[query.ok, query.error, data.items[0]?.id].join("/")}>
          <form action={saveMemoryPhotosAction} className="space-y-3">
            <input type="hidden" name="return_to" value="/memories" />
            <MultiImagePicker />
            <div className="grid gap-3 sm:grid-cols-2">
              <label>照片日期
                <input type="date" name="photo_date" className="field" required max={today}
                  defaultValue={query.date && query.date <= today ? query.date : today} />
              </label>
              <label>分类
                <select
                  name="category"
                  className="field"
                  defaultValue={category === "all" || category === "report" ? "daily" : category}
                >
                  {uploadCategories.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
            </div>
            <input name="caption" aria-label="照片说明" className="field" maxLength={240} placeholder="照片说明（可选）" />
            <SubmitButton pendingText="正在上传…">上传照片</SubmitButton>
          </form>
        </CollectionEditor>
      </FeatureHero>
      <Flash ok={query.ok} error={query.error} />

      <div id="album" className="album-filters scroll-mt-24 mb-4 flex gap-2 overflow-x-auto">
        {categories.map(([value, label]) => (
          <Link
            key={value} aria-current={category === value ? "page" : undefined}
            href={albumHref(value)} prefetch={false}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${category === value ? "bg-brown text-white" : "bg-white text-muted"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <form className="mb-7 flex max-w-md gap-2">
        <input type="hidden" name="category" value={category} />
        <MemoryDateFilter key={query.date} initial={query.date} today={today} />
        <button className="pill-button px-4">查看</button>
      </form>

      {data.items.length ? (
        <MorphingAlbum key={query.cursor ?? "first"} months={months} />
      ) : (
        <EmptyState title={query.cursor || query.date || category !== "all" ? "没有符合条件的照片" : "还没有照片"}
          action={query.cursor || query.date || category !== "all" ? <Link href="/memories" className="pill-button">查看全部照片</Link> : undefined} />
      )}
      {(data.previous || data.next) && (
        <nav aria-label="相册翻页" className="mt-6 flex items-center justify-center gap-4 text-sm font-bold">
          {data.previous && <Link prefetch={false} className="pill-button" href={albumHref(category, data.previous)}>上一页</Link>}
          {data.next && <Link prefetch={false} className="pill-button" href={albumHref(category, data.next)}>下一页</Link>}
        </nav>
      )}
    </main>
  );
}
