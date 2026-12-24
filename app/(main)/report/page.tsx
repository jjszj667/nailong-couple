import { Database, MapPinned } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { TextEffect } from "@/components/fx/text-effect";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { ReportComposer } from "@/components/report/report-composer";
import { ReportTimeline } from "@/components/report/report-timeline";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";
import { getReportsData } from "@/lib/report-data";

export const metadata = { title: "情侣报备" };

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [data, flash] = await Promise.all([getReportsData({ days: 14 }), searchParams]);

  return (
    <main data-feature="report" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="report">
        <h1><TextEffect preset="bounce">报备</TextEffect></h1>
        <p>随时拍张照片带上位置，让 TA 知道你在哪。</p>
      </FeatureHero>

      <Flash {...flash} />

      <section className="mb-5 grid grid-cols-2 gap-3 sm:gap-4" aria-label="今日报备进度">
        <Card interactive className="py-4">
          <p className="text-xs font-semibold text-muted">今日报备奖励</p>
          <p className="mt-1.5 flex items-baseline gap-1 text-2xl font-black text-brown">
            <AnimatedNumber value={data.todayReward} />
            <span className="text-sm font-bold text-muted">/ 10 币</span>
          </p>
        </Card>
        <Card interactive className="py-4">
          <p className="text-xs font-semibold text-muted">近 14 天报备</p>
          <p className="mt-1.5 flex items-baseline gap-1 text-2xl font-black text-brown">
            <AnimatedNumber value={data.totalCount} />
            <span className="text-sm font-bold text-muted">条</span>
          </p>
        </Card>
      </section>

      <ReportComposer
        key={data.today}
        initialTodayReward={data.todayReward}
        schemaMissing={data.schemaMissing}
      />

      {data.schemaMissing ? (
        <EmptyState
          icon={Database}
          title="数据库尚未升级"
          description="请先在 Supabase SQL Editor 运行 两份报备迁移（202612240001 和 202612240002），升级后即可保存和查看双方报备。"
        />
      ) : data.totalCount === 0 ? (
        <EmptyState
          icon={MapPinned}
          title="还没有报备记录"
          description="点上方「立即拍照报备」，发第一张带位置的照片吧。"
        />
      ) : (
        <ReportTimeline
          groups={data.groups}
          partnerName={data.partner?.nickname}
        />
      )}
    </main>
  );
}
