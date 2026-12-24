import { getCoupleContext } from "@/lib/couple-context";
import { getLatestUnreadRelease } from "@/lib/data";
import { ReleasePopup } from "@/components/release-popup";
import { dateInShanghai } from "@/lib/life";
import { PageMotion } from "@/components/page-motion";
import { HomeJourneys } from "@/components/motion/home-journeys";
import { AppHeader } from "@/components/layout/app-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ReportRealtime } from "@/components/report/report-realtime";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const [{ profile, partner }, release] = await Promise.all([
    getCoupleContext(),
    getLatestUnreadRelease(),
  ]);
  return (
    <div className="app-world min-h-screen pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10">
      <AppHeader profile={profile} today={dateInShanghai()} />
      <ReportRealtime userId={profile.id} partnerName={partner?.nickname ?? "TA"} />
      <HomeJourneys />
      <PageMotion>{children}</PageMotion>
      <ReleasePopup key={release?.id ?? "none"} release={release} userId={profile.id} />
      <MobileNav profile={profile} />
    </div>
  );
}
