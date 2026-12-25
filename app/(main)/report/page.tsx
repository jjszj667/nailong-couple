import { Database } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { TextEffect } from "@/components/fx/text-effect";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { ReportComposer } from "@/components/report/report-composer";
import { ReportTimeline } from "@/components/report/report-timeline";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";
import { getReportsData, REPORT_PAGE_SIZE } from "@/lib/report-data";

export const metadata = { title: "情侣报备" };

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; page?: string; filter?: string }>;
}) {
  const flash = await searchParams;
  const filter = flash.filter === "mine" || flash.filter === "partner" ? flash.filter : "all";
  const page = /^\d{1,5}$/.test(flash.page ?? "") ? Math.max(1, Number(flash.page)) : 1;
  const data = await getReportsData({ days: 14, page, filter });
  const admin = data.profile.role === "admin";

  return (
    <main data-feature="report" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="report">
        <h1><TextEffect preset="bounce">报备</TextEffect></h1>
        <p>随时拍张照片带上位置，让 TA 知道你在哪。</p>
      </FeatureHero>

      <Flash {...flash} />

      <section className="mb-5 grid grid-cols-2 gap-3 sm:gap-4" aria-label="今日报备进度">
        <Card className="py-4">
          {admin ? <p className="text-sm font-bold text-brown">管理员报备<br />不计奖励</p> : <>
          <p className="text-xs font-semibold text-muted">今日报备奖励</p>
          <p className="mt-1.5 flex items-baseline gap-1 text-2xl font-black text-brown">
            <AnimatedNumber value={data.todayReward} />
            <span className="text-sm font-bold text-muted">/ 10 币</span>
          </p>
          </>}
        </Card>
        <Card className="py-4">
          <p className="text-xs font-semibold text-muted">近 14 天{filter === "mine" ? "我的" : filter === "partner" ? "对方的" : ""}报备</p>
          <p className="mt-1.5 flex items-baseline gap-1 text-2xl font-black text-brown">
            <AnimatedNumber value={data.totalCount} />
            <span className="text-sm font-bold text-muted">条</span>
          </p>
        </Card>
      </section>

      <ReportComposer
        key={data.today}
        admin={admin}
        initialTodayReward={data.todayReward}
        schemaMissing={data.schemaMissing}
      />

      {data.schemaMissing ? (
        <EmptyState
          icon={Database}
          title="报备功能暂不可用"
          description="请稍后再试。"
        />
      ) : (
        <ReportTimeline
          page={page}
          pages={Math.max(1, Math.ceil(data.totalCount / REPORT_PAGE_SIZE))}
          filter={filter}
          groups={data.groups}
          partnerName={data.partner?.nickname}
        />
      )}
    </main>
  );
}
