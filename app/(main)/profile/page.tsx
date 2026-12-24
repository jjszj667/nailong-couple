import { CompanionAlbum } from "@/components/glass/companion-album";
import { PlaybackSwitch } from "@/components/glass/playback";
import { MotionLevelSwitch } from "@/components/fx/motion-preference";
import { NailongCompanion } from "@/components/nailong-companion";
import Link from "next/link";
import {
  Award,
  CalendarDays,
  Camera,
  ChevronRight,
  Coins,
  Footprints,
  Heart,
  ImageIcon,
  LogOut,
  NotebookPen,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Trash2,
  ScrollText,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { logoutAction, updateProfileAction } from "@/app/actions";
import { getProfileData } from "@/lib/data";
import { getProfileLifeData } from "@/lib/life-data";
import { dateInShanghai } from "@/lib/life";
import { Card } from "@/components/ui/card";
import { Coin } from "@/components/ui/coin";
import { Flash } from "@/components/ui/flash";
import { MediaImage } from "@/components/ui/media-image";
import { SubmitButton } from "@/components/ui/submit-button";
import { ImagePicker } from "@/components/image-picker";

export const metadata = { title: "我的" };

const groups = [
  {
    title: "我的小屋",
    items: [
      ["/wallet", "奶龙币钱包", Coins],
      ["/orders", "我的兑换与惊喜", ReceiptText],
      ["/achievements", "情侣成就", Award],
    ],
  },
  {
    title: "一起生活",
    items: [
      ["/memories", "回忆相册", ImageIcon], ["/story", "我们的故事", Heart],
      ["/calendar", "我们的日历", CalendarDays], ["/daily/today", "奶龙日报", NotebookPen],
      ["/places", "我们的足迹", Footprints], ["/wishes", "愿望清单", Heart],
    ],
  },
  {
    title: "管理与更新",
    items: [["/profile/recently-deleted", "最近删除", Trash2], ["/releases", "更新日志", ScrollText]],
  },
] as const;

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [data, life, flash] = await Promise.all([
    getProfileData(),
    getProfileLifeData(),
    searchParams,
  ]);
  const today = dateInShanghai();
  return (
    <main className="page-shell profile-page">
      <Flash {...flash} />
      <Card className="profile-id">
        <div className="flex min-w-0 items-center gap-4">
          <MediaImage
            src={data.avatarUrl}
            alt={data.profile.nickname}
            className="size-20 rounded-[1.75rem] border-4 border-white shadow-md"
          />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-black text-brown">
              {data.profile.nickname}
            </h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <Coin
                value={life.wallet?.available_balance ?? 0}
                className="text-sm"
              />
              {life.relationshipDays && (
                <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-brown">
                  在一起 {life.relationshipDays} 天
                </span>
              )}
            </div>
          </div>
        </div>
        <NailongCompanion pose="pillow" className="profile-companion" />
      </Card>

      {data.profile.role === "admin" && (
        <Link
          href="/admin"
          className="mt-4 flex min-h-16 items-center gap-3 rounded-[1.75rem] bg-brown px-4 py-3 text-white shadow-[0_12px_30px_rgba(91,69,39,0.2)] transition active:scale-[0.99]"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-nailong text-brown">
            <ShieldCheck className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-black">进入管理后台</span>
            <span className="block text-xs text-white/70">
              管理订单、商品、签到、纪念日和设置
            </span>
          </span>
          <ChevronRight className="size-5 text-white/70" />
        </Link>
      )}

      <div className="profile-columns">
        <div className="profile-stack">
          {groups.map((group) => (
            <section key={group.title}>
              <h2 className="mb-2 px-2 text-sm font-semibold text-muted">
                {group.title}
              </h2>
              <Card className="profile-menu divide-y divide-line p-2">
                {group.items.filter(([href]) => data.profile.role !== "admin" || (href !== "/wallet" && href !== "/orders")).map(([href, label, Icon]) => (
                  <Link
                    href={href === "/daily/today" ? `/daily/${today}` : href}
                    key={label}
                    className="profile-row"
                  >
                    <span className="text-muted">
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-brown">
                        {label}
                      </span>
                    </span>
                    <ChevronRight className="size-4 text-muted" />
                  </Link>
                ))}
              </Card>
            </section>
          ))}
        </div>
        <div className="profile-stack">
          <Card>
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-nailong-deep" />
              <h2 className="font-black text-brown">生活小档案</h2>
            </div>
            <div className="profile-stats">
              {[
                [Camera, "累计签到", data.totalCheckins],
                [Award, "连续签到", `${data.streak} 天`],
                [Coins, "累计获得", data.totalEarned],
                [ReceiptText, "累计兑换", data.totalOrders],
              ].map(([Icon, label, value]) => {
                const StatIcon = Icon as LucideIcon;
                return (
                  <div
                    key={String(label)}
                    className="rounded-2xl bg-amber-50 p-3"
                  >
                    <StatIcon className="size-4 text-nailong-deep" />
                    <p className="mt-2 text-xs text-muted">{String(label)}</p>
                    <p className="mt-1 font-black text-brown">
                      {String(value)}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card>
            <MotionLevelSwitch />
            <PlaybackSwitch settings />
            <CompanionAlbum />
          </Card>
          <Card>
            <div className="flex items-center gap-2">
              <UserRound className="size-5 text-nailong-deep" />
              <h2 className="font-black text-brown">个人资料</h2>
            </div>
            <form action={updateProfileAction} className="mt-4 space-y-4">
              <label className="block text-sm font-semibold text-brown">
                昵称
                <input
                  name="nickname"
                  className="field mt-2"
                  defaultValue={data.profile.nickname}
                  maxLength={30}
                  required
                />
              </label>
              <div className="text-sm font-semibold text-brown">
                <span className="mb-2 block">新头像（可选）</span>
                <ImagePicker name="avatar" purpose="avatar" label="选择新头像" />
              </div>
              <SubmitButton pendingText="正在保存…">保存资料</SubmitButton>
            </form>
            <form
              action={logoutAction}
              className="mt-4 border-t border-line pt-4"
            >
              <SubmitButton
                className="bg-stone-100 text-stone-700 shadow-none"
                pendingText="正在退出…"
              >
                <LogOut className="size-4" />
                退出登录
              </SubmitButton>
            </form>
          </Card>
        </div>
      </div>
    </main>
  );
}
