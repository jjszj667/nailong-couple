import { getCoupleContext } from "@/lib/couple-context";
import { siteRelease } from "@/lib/site-release";
import { ReleasePopup } from "@/components/release-popup";
import { dateInShanghai } from "@/lib/life";
import { PageMotion } from "@/components/page-motion";
import { AppHeader } from "@/components/layout/app-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PushDeviceGuard } from "@/components/push-settings-card";
import { ReportRealtime } from "@/components/report/report-realtime";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const { profile, partner } = await getCoupleContext();
  return (
    <div className="app-world min-h-screen pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10">
      <PushDeviceGuard userId={profile.id} />
      <AppHeader profile={profile} today={dateInShanghai()} />
      <ReportRealtime userId={profile.id} partnerName={partner?.nickname ?? "TA"} />
      <PageMotion>{children}</PageMotion>
      <ReleasePopup key={siteRelease.id} release={siteRelease} userId={profile.id} />
      <MobileNav profile={profile} />
    </div>
  );
}
