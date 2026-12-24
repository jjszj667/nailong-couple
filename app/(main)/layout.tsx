import { dateInShanghai } from "@/lib/life";
import { PageMotion } from "@/components/page-motion";
import { HomeJourneys } from "@/components/motion/home-journeys";
import { requireUser } from "@/lib/auth";
import { AppHeader } from "@/components/layout/app-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ReportRealtime } from "@/components/report/report-realtime";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  return (
    <div className="app-world min-h-screen pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10">
      <AppHeader profile={profile} today={dateInShanghai()} />
      <ReportRealtime userId={profile.id} />
      <HomeJourneys />
      <PageMotion>{children}</PageMotion>
      <MobileNav profile={profile} />
    </div>
  );
}
