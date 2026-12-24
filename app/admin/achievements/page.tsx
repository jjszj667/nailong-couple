import Link from "next/link";
import { Trophy } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getCoupleContext } from "@/lib/couple-context";
import { getAchievementsData } from "@/lib/life-data";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default async function AdminAchievementsPage() {
  await requireAdmin();
  const { partner } = await getCoupleContext();
  const data = partner ? await getAchievementsData(partner.id) : null;
  const unlocked = new Set(data?.unlocked.map((item) => item.achievement_id) ?? []);
  return <div><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-black text-brown">成就查看</h2><p className="mt-1 text-sm text-muted">徽章由真实记录计算并在数据库中防重复解锁。</p></div><Link href="/achievements" className="pill-button"><Trophy className="size-4" />查看徽章柜</Link></div>{data ? <div className="grid gap-3 sm:grid-cols-2">{data.definitions.map((definition) => <Card key={definition.id} className={`p-4 ${unlocked.has(definition.id) ? "border-amber-300 bg-amber-50" : "opacity-65"}`}><div className="flex items-center justify-between"><h3 className="font-black text-brown">{definition.title}</h3><span className="text-xs font-bold text-muted">{Math.min(data.progress[definition.metric] ?? 0, definition.target)} / {definition.target}</span></div><p className="mt-1 text-sm text-muted">{definition.description}</p></Card>)}</div> : <EmptyState icon={Trophy} title="还没有普通用户。" description="设置好关系成员后，可以查看真实记录解锁的徽章。" />}</div>;
}
