import { GlassLink } from "@/components/glass/link";
import { MemoryDateFilter } from "@/components/glass/date-fields";
import { FeatureHero } from "@/components/feature-hero";
import { MorphingAlbum } from "@/components/fx/morphing-album";
import { TextEffect } from "@/components/fx/text-effect";
import Link from "next/link";
import { ImagePlus } from "lucide-react";
import { getMemoriesData } from "@/lib/data";
import { dateInShanghai } from "@/lib/life";
import { formatDate } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "我们的回忆" };

const categories = [
  ["all", "全部"],
  ["food", "吃饭"],
  ["life", "生活"],
  ["travel", "旅行"],
  ["date", "约会"],
  ["gift", "礼物"],
  ["other", "其他"],
] as const;

export default async function MemoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; category?: string }>;
}) {
  const query = await searchParams;
  const category = categories.some(([value]) => value === query.category)
    ? query.category!
    : "all";
  const data = await getMemoriesData(query.date, category);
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
          sourceLabel: item.source === "checkin" ? "吃饭签到" : "生活照片",
        })),
    };
  });

  return (
    <main data-feature="memories" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="memories"><h1><TextEffect preset="blur">回忆相册</TextEffect></h1>
        <GlassLink className="self-start" href={`/calendar/${dateInShanghai()}#photos`}>
          <ImagePlus className="size-4" /> 添加照片
        </GlassLink></FeatureHero>

      <div className="album-filters mb-4 flex gap-2 overflow-x-auto">
        {categories.map(([value, label]) => (
          <Link
            key={value} aria-current={category === value ? "page" : undefined}
            href={`/memories?category=${value}${query.date ? `&date=${query.date}` : ""}`}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${category === value ? "bg-brown text-white" : "bg-white text-muted"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <form className="mb-7 flex max-w-md gap-2">
        <input type="hidden" name="category" value={category} />
        <MemoryDateFilter key={query.date} initial={query.date} today={dateInShanghai()} />
        <button className="pill-button px-4">查看</button>
      </form>

      {data.items.length ? (
        <MorphingAlbum months={months} />
      ) : (
        <EmptyState title={query.date || category !== "all" ? "没有符合条件的照片" : "还没有照片"}
          action={query.date || category !== "all" ? <Link href="/memories" className="pill-button">查看全部照片</Link> : undefined} />
      )}
    </main>
  );
}
