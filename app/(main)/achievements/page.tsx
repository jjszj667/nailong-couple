import { FeatureHero } from "@/components/feature-hero";
import { InViewItem, InViewStagger } from "@/components/fx/in-view-stagger";
import { TextEffect } from "@/components/fx/text-effect";
import { Award, CalendarDays, Coins, Flame, Gift, Heart, Sparkles, Star, Utensils } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getAchievementsData } from "@/lib/life-data";
import { Card } from "@/components/ui/card";

export const metadata = { title: "情侣成就" };

const icons: Record<string, LucideIcon> = { utensils: Utensils, flame: Flame, heart: Heart, coins: Coins, gift: Gift, calendar: CalendarDays, sparkles: Sparkles, star: Star, badge: Award };

export default async function AchievementsPage() {
  const data = await getAchievementsData();
  const unlocked = new Set(data.unlocked.map((item) => item.achievement_id));
  return <main data-feature="achievements" className="page-shell feature-page py-6 sm:py-10"><FeatureHero feature="achievements"><h1><TextEffect preset="blur">情侣成就</TextEffect></h1><p>已解锁 {unlocked.size} / {data.definitions.length} 枚徽章</p></FeatureHero>
    <InViewStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.definitions.map((definition) => { const Icon = icons[definition.icon] ?? Award; const done = unlocked.has(definition.id); const current = Math.min(data.progress[definition.metric] ?? 0, definition.target); const percent = Math.min(100, Math.round(current / definition.target * 100)); return <InViewItem key={definition.id}><Card interactive className={`relative h-full overflow-hidden ${done ? "fx-achievement-sweep border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50" : "bg-stone-50 opacity-70 grayscale"}`}><div className={`flex size-14 items-center justify-center rounded-3xl ${done ? "bg-nailong text-brown shadow-md" : "bg-stone-200 text-stone-500"}`}><Icon className="size-7" /></div><h2 className="mt-4 text-lg font-black text-brown">{definition.title}</h2><p className="mt-1 text-sm leading-6 text-muted">{definition.description}</p><div className="mt-5"><div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted"><span>{done ? "已解锁" : "解锁进度"}</span><span>{current} / {definition.target}</span></div><div className="h-2 overflow-hidden rounded-full bg-stone-200"><div className={`progress-fill h-full rounded-full ${done ? "bg-gradient-to-r from-amber-400 to-orange-400" : "bg-stone-400"}`} style={{ width: `${percent}%` }} /></div></div>{done && <Sparkles className="absolute right-5 top-5 size-5 text-orange" />}</Card></InViewItem>; })}</InViewStagger>
  </main>;
}
