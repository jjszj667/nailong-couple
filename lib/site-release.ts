import type { ReleaseAnnouncement } from "@/types/database";

// Shipped with this build. No account, service key or write to the announcements table is needed.
const version = "2026.12.12";
const published = "2026-12-12T08:18:00+08:00";

export const siteRelease: ReleaseAnnouncement = {
  id: `site-${version}`,
  version,
  title: "小屋换新了",
  content: [
    "签到、纪念日和心情都搬到了首页。其他功能可以从右上角的「更多」找到。",
    "点一下太阳和月亮，就能在晴空和星夜之间切换。左右滑动奶龙，还能换个动作。",
    "这次新增了 18 个奶龙造型，打开「我的」里的「奶龙小相册」就能看全。回忆相册也可以左右滑动翻页了。",
    "已有记录和奶龙币余额不受这次更新影响，签到和兑换规则保持不变。",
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
