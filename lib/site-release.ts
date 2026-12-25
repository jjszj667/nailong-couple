import type { ReleaseAnnouncement } from "@/types/database";

// Shipped with this build. No account, service key or write to the announcements table is needed.
const version = "2026.12.26";
const published = "2026-12-26T01:30:00+08:00";

export const siteRelease: ReleaseAnnouncement = {
  id: `site-${version}`,
  version,
  title: "小屋轻量化升级：双向互动、离线提醒与回忆工具",
  content: [
    "支持「添加到手机主屏幕」与离线消息提醒：在「我的」页面可开启系统推送或填写 Bark 链接，关掉网页也能及时收到 TA 的报备、心情和便签。",
    "报备与首页支持双向互动：报备卡片可直接点贴贴表情和一句话回复，报备照片自动汇入回忆相册与日历；首页心情、今日一句与冰箱贴便签双方都能直接回应。",
    "新增两个日常小工具：签到页顶部可「摇一摇今天吃什么」（自动联动你们的美食足迹），故事页新增月度/年度回忆小结，并支持一键导入纪念日到手机日历（.ics）及导出回忆备份。",
    "全站玻璃组件与后台大幅瘦身：替换超重渲染引擎，天空场景支持按早晚自动切换，手机浏览更省电顺滑。",
  ].join("\n\n"),
  status: "published",
  is_forced: false,
  published_at: published,
  created_at: published,
  updated_at: published,
};

export function withSiteRelease(releases: ReleaseAnnouncement[]) {
  if (releases.some((release) => release.version === version)) return releases;
  return [...releases, siteRelease].sort(
    (a, b) => Date.parse(b.published_at ?? b.created_at) - Date.parse(a.published_at ?? a.created_at),
  );
}

export function currentRelease(release: ReleaseAnnouncement | null, read: boolean) {
  if (!release) return siteRelease;
  if (release.is_forced && !read) return release;
  const latest = withSiteRelease([release])[0];
  return latest === release && read ? null : latest;
}
