import { HomeOverview } from "@/components/home-overview";
import { ReportComposer } from "@/components/report/report-composer";
import { SkyModeSelector } from "@/components/glass/sky";
import { Card } from "@/components/ui/card";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FeatureHero } from "@/components/feature-hero";
import { PreviewJournal } from "./preview-journal";
import { PageMotion } from "@/components/page-motion";
import { DesignLab } from "@/components/motion/design-lab";
import { AppHeader } from "@/components/layout/app-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import type { Profile } from "@/types/database";

const fixtureProfile: Profile = { id: "visual-fixture", nickname: "视觉预览", role: "user", avatar_url: null, created_at: "2026-10-03", updated_at: "2026-10-03" };

export default async function DesignPreview({ searchParams }: { searchParams: Promise<{ viewport?: string; lab?: string }> }) {
  // Keep the production 404 out of EdgeOne's static HTML output.
  await connection();
  if (process.env.NODE_ENV !== "development") notFound();
  const { viewport, lab } = await searchParams;
  if (lab === "report") return <ReportComposer initialTodayReward={0} />;
  if (viewport === "mobile") return <div style={{ padding: 20 }}><p>手机视觉检查 · 390px</p><iframe title="390px 手机预览" src="/design-preview" style={{ width: 390, height: 850, border: "1px solid #ddd", marginTop: 12 }} /></div>;
  return (
    <div className="app-world min-h-screen pb-28 md:pb-10">
      <AppHeader profile={fixtureProfile} today="2026-10-03" />
      <PageMotion>
        <main className="page-shell home-page">
          <HomeOverview nickname="JJ" today="2026-10-03" admin={false} days={365}
            event={{ title: "第一次旅行", occurrence: "2026-10-08", daysAway: 5 }}
            extra={0} otherToday={0} balance={128} income={10} meals={[{ done: true }, { done: false }]} />
          {lab === "1" ? <section className="mt-10">
          <p className="mb-4 text-xs text-muted">开发预览 · 使用示例数据</p>
          <DesignLab />
          <div className="mt-8"><FeatureHero feature="places"><h1>和你一起，去看看。</h1></FeatureHero></div>
          </section> : lab === "sky" ? <section className="mt-6"><Card><SkyModeSelector /></Card></section> : <PreviewJournal today="2026-10-03" />}
        </main>
      </PageMotion>
      <MobileNav profile={fixtureProfile} />
    </div>
  );
}
