import { GlassAlbum } from "@/components/glass/album";
import { GlassLink } from "@/components/glass/link";
import { MemoryDateFilter } from "@/components/glass/date-fields";
import { FeatureHero } from "@/components/feature-hero";
import Link from "next/link";
import { CalendarDays, ImagePlus } from "lucide-react";
import { getMemoriesData } from "@/lib/data";
import { dateInShanghai } from "@/lib/life";
import { formatDate } from "@/lib/utils";
import { MediaImage } from "@/components/ui/media-image";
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
  const photos = data.items.flatMap(item => item.signedUrl
    ? [{ id: item.id, src: item.signedUrl, caption: item.caption, date: formatDate(item.date) }] : []);
  const positions = new Map(photos.map((photo, index) => [photo.id, index]));
  const months = Array.from(
    new Set(data.items.map((item) => item.date.slice(0, 7))),
  );

  return (
    <main data-feature="memories" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="memories"><h1>回忆相册</h1>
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
        <GlassAlbum key={photos[0]?.id} photos={photos}>
          <div className="space-y-9">
            {months.map((month) => {
              const [year, monthNumber] = month.split("-").map(Number);
              const items = data.items.filter((item) =>
                item.date.startsWith(month),
              );
              return (
                <section key={month}>
                  <div className="mb-3 flex items-center gap-2">
                    <CalendarDays className="size-5 text-nailong-deep" />
                    <h2 className="text-lg font-black text-brown">
                      {year} 年 {monthNumber} 月
                    </h2>
                    <span className="text-xs text-muted">{items.length} 张</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {items.map((item) => (
                      <figure data-album-print
                        key={item.id}
                        className="soft-card min-w-0 overflow-hidden p-2"
                      >
                        <a
                          data-photo={positions.get(item.id)}
                          href={item.signedUrl || undefined}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="查看大图"
                        >
                          <MediaImage
                            src={item.signedUrl}
                            alt={item.caption}
                            className="aspect-square w-full rounded-[1.25rem]"
                          />
                        </a>
                        <figcaption className="p-2">
                          <p className="line-clamp-2 text-sm font-bold text-brown">
                            {item.caption}
                          </p>
                          <p className="mt-1 text-[11px] text-muted">
                            {item.owner?.nickname ?? "我们"} ·{" "}
                            {formatDate(item.date)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            来源：
                            {item.source === "checkin" ? "吃饭签到" : "生活照片"}
                          </p>
                          <Link
                            href={`/calendar/${item.date}`}
                            className="mt-2 inline-flex text-xs font-bold text-nailong-deep"
                          >
                            看看那一天 →
                          </Link>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </GlassAlbum>
      ) : (
        <EmptyState title={query.date || category !== "all" ? "没有符合条件的照片" : "还没有照片"}
          action={query.date || category !== "all" ? <Link href="/memories" className="pill-button">查看全部照片</Link> : undefined} />
      )}
    </main>
  );
}
