import Link from "next/link";
import { FeatureHero } from "@/components/feature-hero";
import { CalendarDays, CalendarHeart, Download, Heart, MapPin, Plane, Sparkles } from "lucide-react";
import { getStoryData } from "@/lib/life-data";
import { formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { MediaImage } from "@/components/ui/media-image";
import { EmptyState } from "@/components/ui/empty-state";
import { AnniversaryMoment } from "@/components/anniversary-moment";

export const metadata = { title: "我们的故事" };

const icons: Record<string, typeof Heart> = {
  anniversary: Heart,
  travel: Plane,
  date: MapPin,
  birthday: Sparkles,
  special: CalendarHeart,
};

export default async function StoryPage() {
  const data = await getStoryData();
  const monthLabel = `${Number(data.today.slice(5, 7))} 月`;
  const yearLabel = `${data.today.slice(0, 4)} 年`;

  return (
    <main data-feature="story" className="page-shell feature-page max-w-4xl py-7 sm:py-10">
      <FeatureHero feature="story"><h1>我们的故事</h1></FeatureHero>
      {data.relationshipDays !== null && <AnniversaryMoment title="我们的故事，已经走过" days={data.relationshipDays} />}

      <section className="mt-6 grid gap-4 sm:grid-cols-2" aria-label="回忆小结与数据备份">
        <Card className="bg-gradient-to-br from-amber-50/90 to-white">
          <p className="text-xs font-bold text-nailong-deep">{monthLabel}回忆小结</p>
          <dl className="mt-3 grid grid-cols-2 gap-2.5 text-sm">
            <div>
              <dt className="text-xs text-muted">好好吃饭</dt>
              <dd className="font-black text-brown">{data.recap.month.meals} 顿</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">安心报备</dt>
              <dd className="font-black text-brown">{data.recap.month.reports} 次</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">高频心情</dt>
              <dd className="font-black text-brown">{data.recap.month.topMood ?? "待记录"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">新足迹 / 心愿</dt>
              <dd className="font-black text-brown">
                {data.recap.month.places} 处 · {data.recap.month.wishes} 个
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="flex flex-col justify-between bg-gradient-to-br from-rose-50/80 to-white">
          <div>
            <p className="text-xs font-bold text-rose-500">{yearLabel}共同足迹</p>
            <p className="mt-2 text-sm leading-6 text-brown">
              今年一共打卡 <strong>{data.recap.year.meals}</strong> 顿饭、报备{" "}
              <strong>{data.recap.year.reports}</strong> 次、去过{" "}
              <strong>{data.recap.year.places}</strong> 个地方、实现了{" "}
              <strong>{data.recap.year.wishes}</strong> 个心愿。
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href="/api/export/calendar.ics"
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3.5 py-1.5 text-xs font-bold text-brown hover:bg-rose-200/80"
            >
              <CalendarDays className="size-3.5" />
              导入纪念日到手机日历 (.ics)
            </a>
            <a
              href="/api/export/memories.json"
              className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3.5 py-1.5 text-xs font-bold text-brown hover:bg-stone-200"
            >
              <Download className="size-3.5" />
              导出回忆备份 (.json)
            </a>
          </div>
        </Card>
      </section>

      {data.events.length ? (
        <section className="relative mx-auto mt-8 max-w-2xl pl-10 sm:pl-14">
          <div className="absolute bottom-10 left-[1.15rem] top-5 w-1 rounded-full bg-gradient-to-b from-nailong via-amber-300 to-rose-200 sm:left-[1.65rem]" />
          <div className="space-y-6">
            {data.events.map((event) => {
              const Icon = icons[event.event_type] ?? Heart;
              const photo = data.photos.find(
                (item) => item.photo_date === event.event_date,
              );
              return (
                <article key={event.id} className="relative">
                  <span className="absolute -left-10 top-5 z-10 flex size-9 items-center justify-center rounded-full border-4 border-milk bg-nailong text-brown shadow-sm sm:-left-14 sm:size-11">
                    <Icon className="size-4 sm:size-5" />
                  </span>
                  <Link href={`/calendar/${event.event_date}`}>
                    <Card className="overflow-hidden p-0 transition hover:-translate-y-0.5">
                      {photo && (
                        <MediaImage
                          src={photo.signed_url}
                          alt={photo.caption || event.title}
                          className="aspect-[16/7] w-full"
                        />
                      )}
                      <div className="p-5">
                        <p className="text-xs font-bold text-nailong-deep">
                          {formatDate(event.event_date)}
                        </p>
                        <h2 className="mt-1 text-xl font-black text-brown">
                          {event.title}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-muted">
                          {event.note || "这一天，故事又向前走了一小步。"}
                        </p>
                      </div>
                    </Card>
                  </Link>
                </article>
              );
            })}
            <article className="relative">
              <span className="absolute -left-10 top-4 z-10 flex size-9 items-center justify-center rounded-full border-4 border-milk bg-rose-200 text-rose-600 sm:-left-14 sm:size-11">
                <Heart className="size-4 fill-current sm:size-5" />
              </span>
              <Card className="bg-gradient-to-r from-amber-50 to-rose-50">
                <p className="text-xs font-bold text-rose-500">今天</p>
                <p className="mt-1 text-lg font-black text-brown">
                  {data.relationshipDays
                    ? `我们已经一起走过 ${data.relationshipDays} 天`
                    : "我们的故事还在继续"}
                </p>
              </Card>
            </article>
          </div>
        </section>
      ) : (
        <EmptyState
          className="mt-8"
          icon={CalendarHeart}
          title="故事才刚刚开始"
          description="把重要的日子加入这里，慢慢写成你们的故事。"
          size="lg"
          action={<Link href="/calendar" className="pill-button">记录第一个故事</Link>}
        />
      )}
    </main>
  );
}
