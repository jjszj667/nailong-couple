import { Brand } from "@/components/layout/brand";
import { SkySwitch } from "@/components/glass/sky";
import Link from "next/link";
import { FeatureDock } from "@/components/feature-dock";
import { DesktopNav } from "@/components/layout/desktop-nav";
import type { Profile } from "@/types/database";
import { MediaImage } from "@/components/ui/media-image";
import { getPublicImageUrl } from "@/lib/utils";

export function AppHeader({ profile, today }: { profile: Profile; today: string }) {
  const avatar = getPublicImageUrl("avatars", profile.avatar_url);
  return (
    <header className="app-header sticky top-0 z-40 border-b border-line/70 bg-cream/85 backdrop-blur-xl">
      <div className="page-shell header-row">
        <Link href="/"><Brand /></Link>
        <DesktopNav admin={profile.role === "admin"} />
        <div className="header-actions flex items-center gap-2.5">
          <SkySwitch />
          <FeatureDock admin={profile.role === "admin"} today={today} />
          <Link href="/profile" aria-label="个人中心" className="hidden md:block">
            <MediaImage src={avatar} alt={profile.nickname || "我的头像"} className="size-10 rounded-full border-2 border-white shadow-sm" />
          </Link>
        </div>
      </div>
    </header>
  );
}
