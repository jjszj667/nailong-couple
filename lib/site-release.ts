import type { ReleaseAnnouncement } from "@/types/database";

// Shipped with this build. No account, service key or write to the announcements table is needed.
const version = "2026.12.24";
const published = "2026-12-24T20:00:00+08:00";

export const siteRelease: ReleaseAnnouncement = {
  id: `site-${version}`,
  version,
  title: "情侣报备和全站新动效上线啦",
  content: [
    "新增「情侣报备」功能：点底部中间的亮眼报备按钮，随时拍照带上此刻位置发给 TA，两个人都能发也能看。",
    "普通用户每次报备可获得 2 枚奶龙币（每天上限 10 枚，管理员不计奖励），对方报备时顶部会弹出实时提醒，点开还能在地图里看位置。",
    "全站动效全面升级：新增星夜极光背景、点击星火、按钮水波纹、流光边框、数字滚轮、3D 倾斜卡片和回忆大图展开动效。",
    "如果觉得动画太华丽，可以在「我的」页面把「动画效果」切换成精简模式。已有记录和奶龙币不受影响。",
  ].join("\n\n"),
  status: "published",
  is_forced: false,
  published_at: published,
  created_at: published,
  updated_at: published,
};

export function withSiteRelease(releases: ReleaseAnnouncement[]) {
  if (releases.some(release => release.version === version)) return releases;
  return [...releases, siteRelease].sort((a, b) =>
    Date.parse(b.published_at ?? b.created_at) - Date.parse(a.published_at ?? a.created_at));
}

export function currentRelease(release: ReleaseAnnouncement | null, read: boolean) {
  if (!release) return siteRelease;
  if (release.is_forced && !read) return release;
  const latest = withSiteRelease([release])[0];
  return latest === release && read ? null : latest;
}
