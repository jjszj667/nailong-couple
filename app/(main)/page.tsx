import { HomeJournal } from "@/components/home-journal";
import { HomeOverview } from "@/components/home-overview";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import Link from "next/link";
import {
  BookOpen,
  Heart,
  ChevronDown,
  Sparkles,
  Target,
} from "lucide-react";
import { getHomePageData } from "@/lib/life-data";
import { getLatestPartnerReport } from "@/lib/report-data";
import { Card } from "@/components/ui/card";
import { Coin } from "@/components/ui/coin";
import { Flash } from "@/components/ui/flash";
import { MediaImage } from "@/components/ui/media-image";
import { MoodLetter } from "@/components/mood-letter";
import { formatDate, getPublicImageUrl } from "@/lib/utils";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [{ overview: data, life }, flash] = await Promise.all([
    getHomePageData(),
    searchParams,
  ]);
  const partnerReport = await getLatestPartnerReport(
    life.partner?.id,
    life.partner?.nickname,
  );
  const balance = data.wallet?.available_balance ?? 0;
  const total = balance + (data.wallet?.frozen_balance ?? 0);
  const highlightedEvent =
    life.nearEvents[0] ?? life.upcoming ?? life.latestPastEvent;
  const extraNearEvents = Math.max(0, life.nearEvents.length - 1);
  const isAdmin = data.profile.role === "admin";
  const memory = life.randomMemory;
  const memoryHasPhoto = Boolean(memory?.signed_url && (memory.kind === "photo" || memory.kind === "place"));
  const memoryKey = memory && (memoryHasPhoto ? `memory-${memory.id}` : `day-${memory.memory_date}`);
  const memoryHref = memory && `/calendar/${memory.memory_date}#${memoryKey}`;
  const partnerTodayCheckins = life.partner
    ? life.coupleCheckins.filter(
        (item) => item.user_id === life.partner?.id,
      )
    : [];
  const partnerLunch = partnerTodayCheckins.find(
    (item) => item.type === "lunch",
  );
  const partnerDinner = partnerTodayCheckins.find(
    (item) => item.type === "dinner",
  );
  const todayMeals = [
    {
      done: isAdmin ? Boolean(partnerLunch) : data.lunchDone,
      checkin: isAdmin ? partnerLunch : null,
    },
    {
      done: isAdmin ? Boolean(partnerDinner) : data.dinnerDone,
      checkin: isAdmin ? partnerDinner : null,
    },
  ];

  return (
    <main className="page-shell home-page py-5 sm:py-9">
      <Flash {...flash} />
      <HomeOverview nickname={data.profile.nickname} today={data.today} total={total}
        income={data.todayIncome} admin={isAdmin} partner={life.partner?.nickname}
        days={life.relationshipDays} relationship={life.relationship?.title}
        event={highlightedEvent} extra={extraNearEvents} otherToday={life.otherTodayEvents.length}
        moodRecorded={Boolean(life.mood)} meals={todayMeals} partnerReport={partnerReport} />

      {data.announcement && (
        <Card className="mt-4 flex items-start gap-3 border-amber-200 bg-amber-50/90 py-4">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-orange" />
          <div>
            <p className="text-xs font-bold text-nailong-deep">
              {life.partner?.nickname ?? "TA"} 给你留了一句话
            </p>
            <p className="mt-1 text-sm font-bold text-brown">
              {data.announcement.title}
            </p>
            <p className="mt-1 text-sm leading-6 text-brown">
              {data.announcement.content}
            </p>
          </div>
        </Card>
      )}

      <HomeJournal
        today={data.today}
        moods={life.recentMoods}
        mood={life.mood}
        note={life.note?.content}
        partner={life.partner?.nickname}
        partnerMood={life.coupleMoods.find(item => item.user_id === life.partner?.id)}
        partnerNote={life.coupleNotes.find(item => item.user_id === life.partner?.id)?.content}
        letter={life.response && (
            <MoodLetter key={life.response.updated_at} receipt={`${data.profile.id}:${life.response.id}:${life.response.updated_at}`} sender={life.responseFrom?.nickname ?? life.partner?.nickname ?? "TA"}>
              <p className="whitespace-pre-wrap break-words text-lg font-bold">{life.response.content}</p>
              {life.response.coin_reward > 0 && <p className="mt-2 text-sm text-muted">还偷偷塞给你 <Coin value={life.response.coin_reward} className="text-sm" /></p>}
            </MoodLetter>
          )}
        memory={memory && memoryKey && memoryHref && (
            <Card data-journey-card className="memory-paper overflow-hidden p-0">
              {memory.signed_url && <Link href={memoryHref} data-entry="old-photo" data-journey={memoryKey} className="memory-paper-frame relative">
                <MediaImage journeyMark src={memory.signed_url} alt={memory.title} className="aspect-[16/7] w-full" />
                <GlassCard className="photo-date absolute bottom-3 left-3 rounded-full px-3 py-1.5 text-xs font-bold" tint={0.8}>{formatDate(memory.memory_date)}</GlassCard>
              </Link>}
              <div className="p-5">
                <div className="flex items-center gap-2 text-nailong-deep">
                  <BookOpen className="size-5" />
                  <p className="text-xs font-bold">
                    往日回忆
                  </p>
                </div>
                <p className="mt-3 text-xs text-muted">
                  {!memoryHasPhoto && <span data-journey-mark className="mr-2 inline-block">{formatDate(memory.memory_date)}</span>}
                  {memory.isOnThisDay
                    ? "那年今日"
                    : `${memory.daysAgo} 天前`}
                  {memory.owner &&
                    ` · ${memory.owner.nickname}`}
                </p>
                <p className="mt-1 font-black text-brown">
                  {memory.title}
                </p>
                {memory.body && (
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted">
                    {memory.body}
                  </p>
                )}
                <Link
                  href={memoryHref} data-entry="old-story" data-journey={memoryKey}
                  className="mt-3 inline-flex text-xs font-bold text-nailong-deep"
                >
                  看看那一天 →
                </Link>
              </div>
            </Card>
          )}
        sidebar={<>
          {!isAdmin && data.goalProduct && (
            <Card data-journey-card className="bg-gradient-to-br from-amber-50 to-orange-50">
              <div className="flex items-center gap-2">
                <Target className="size-5 text-nailong-deep" />
                <h2>下一份期待</h2>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Link href={`/shop/${data.goalProduct.id}`} data-entry="goal-photo" data-journey={`product-${data.goalProduct.id}`} aria-label={`查看${data.goalProduct.name}`}>
                <MediaImage journeyMark
                  src={getPublicImageUrl(
                    "product-images",
                    data.goalProduct.image_url,
                  )}
                  alt={data.goalProduct.name}
                  className="size-14 rounded-2xl"
                />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-black text-brown">
                    {data.goalProduct.name}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {data.goalRemaining > 0
                      ? `还差 ${data.goalRemaining} 奶龙币`
                      : "已经攒够啦！"}
                  </p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                <div
                  className="progress-fill h-full rounded-full bg-gradient-to-r from-nailong to-orange"
                  style={{ width: `${data.goalProgress}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted">
                <span>
                  {balance} / {data.goalProduct.price}
                </span>
                <Link
                  href={`/shop/${data.goalProduct.id}`} data-entry="goal-link" data-journey={`product-${data.goalProduct.id}`}
                  className="font-bold text-nailong-deep"
                >
                  去看看 →
                </Link>
              </div>
            </Card>
          )}

          {life.wishes.length > 0 && (
            <Card>
              <div className="flex items-center justify-between">
                <h2 className="font-black text-brown">最近愿望</h2>
                <Link href="/wishes" data-entry="recent-wishes" data-journey="wishes" className="text-xs font-bold text-muted">
                  全部
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {life.wishes.map((wish) => (
                  <div
                    key={wish.id}
                    className="flex items-center gap-2 border-b border-line py-2 last:border-0"
                  >
                    <Heart className="size-4 text-orange" />
                    <span className="text-sm font-semibold text-brown">
                      {wish.title}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {!isAdmin && data.products.length > 0 && <Card className="journal-fold">
            <details className="journal-details">
              <summary>推荐兑换 <ChevronDown /></summary>
              <div className="divide-y divide-line">
              {data.products.slice(0, 3).map((product) => (
                <Link href={`/shop/${product.id}`} key={product.id} data-entry={`recommended-${product.id}`} data-journey={`product-${product.id}`}>
                  <div className="flex items-center gap-3 py-3">
                    <MediaImage journeyMark
                      src={getPublicImageUrl(
                        "product-images",
                        product.image_url,
                      )}
                      alt={product.name}
                      className="size-16 rounded-2xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-brown">
                        {product.name}
                      </p>
                      <p className="mt-1 line-clamp-1 text-xs text-muted">
                        {product.product_type === "mystery"
                          ? product.mystery_hint
                          : product.description}
                      </p>
                      <Coin value={product.price} className="mt-2 text-sm" />
                    </div>
                  </div>
                </Link>
              ))}
              </div>
              <Link href="/shop" data-entry="recommended-shop" data-journey="shop" className="block py-2 text-sm font-bold text-muted">查看商店 →</Link>
            </details>
          </Card>}

          {(life.activities.length > 0 || data.transactions.length > 0) && <Card className="journal-fold">
            <details className="journal-details">
              <summary>最近动态 <ChevronDown /></summary>
            <div className="mt-3 divide-y divide-line">
              {life.activities.slice(0, 2).map((item) => (
                <div key={item.id} className="py-3">
                  <p className="text-sm text-brown">{item.text}</p>
                </div>
              ))}
              {data.transactions.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <p className="min-w-0 truncate text-sm text-brown">
                    {item.operator_id &&
                    item.operator_id === life.partner?.id &&
                    item.direction === "income"
                      ? `${life.partner.nickname} 偷偷塞给你奶龙币`
                      : item.reason}
                  </p>
                  <span
                    className={`text-sm font-bold ${item.amount > 0 ? "text-green-700" : "text-muted"}`}
                  >
                    {item.amount > 0 ? "+" : ""}
                    {item.amount}
                  </span>
                </div>
              ))}
            </div>
            </details>
          </Card>}
        </>}
      />
    </main>
  );
}
