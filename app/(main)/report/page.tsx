import { Database } from "lucide-react";
import { FeatureHero } from "@/components/feature-hero";
import { TextEffect } from "@/components/fx/text-effect";
import { ReportComposer } from "@/components/report/report-composer";
import { ReportTimeline } from "@/components/report/report-timeline";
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
      </FeatureHero>

      <Flash {...flash} />

      {data.schemaMissing ? (
        <EmptyState
          icon={Database}
          title="报备功能暂不可用"
          description="请稍后再试。"
        />
      ) : (
        <>
          <ReportComposer key={data.today} admin={admin} initialTodayReward={data.todayReward} />
          <ReportTimeline
            count={data.totalCount}
            page={page}
            pages={Math.max(1, Math.ceil(data.totalCount / REPORT_PAGE_SIZE))}
            filter={filter}
            groups={data.groups}
            partnerName={data.partner?.nickname}
          />
        </>
      )}
    </main>
  );
}
