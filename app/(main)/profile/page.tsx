import { MotionLevelSwitch } from "@/components/fx/motion-preference";
import { SkyModeSelector } from "@/components/glass/sky";
import { NailongCompanion } from "@/components/nailong-companion";
import { LogoutWithPushCleanup, PushSettingsCard } from "@/components/push-settings-card";
import { UpdateNotice } from "@/components/release-popup";
import Link from "next/link";
import {
  Award,
  Bell,
  CalendarDays,
  Camera,
  ChevronRight,
  Coins,
  Download,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { saveWechatModeAction, updateProfileAction } from "@/app/actions";
import { getProfileData } from "@/lib/data";
import { getProfileLifeData } from "@/lib/life-data";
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
      ["/achievements", "情侣成就", Award],
      ["/profile/recently-deleted", "最近删除", Trash2],
    ],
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
              订单审核、商品管理、奶龙币调整、愿望准备与设置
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
                {group.items
                  .filter(([href]) => data.profile.role !== "admin" || href !== "/wallet")
                  .map(([href, label, Icon]) => (
                    <Link href={href} key={label} className="profile-row">
                      <span className="text-muted">
                        <Icon className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-brown">{label}</span>
                      </span>
                      <ChevronRight className="size-4 text-muted" />
                    </Link>
                  ))}
              </Card>
            </section>
          ))}

          <Card>
            <div className="mb-3 flex items-center gap-2">
              <Bell className="size-5 text-nailong-deep" />
              <h2 className="font-black text-brown">桌面应用与离线提醒</h2>
            </div>
            {life.wechatMode && (
              <form id="wechat" action={saveWechatModeAction} className="mb-4 scroll-mt-24 rounded-2xl border border-line bg-white/80 p-3.5">
                <fieldset>
                  <legend className="text-sm font-bold text-brown">微信提醒</legend>
                  <div className="mt-2 flex flex-wrap gap-1 rounded-2xl bg-stone-100 p-1">
                    {([["all", "全天接收"], ["day", "夜间免打扰"], ["off", "关闭"]] as const).map(([value, label]) => (
                      <label key={value} className="relative flex-1 cursor-pointer">
                        <input className="peer sr-only" type="radio" name="wechat_mode" value={value}
                          defaultChecked={life.wechatMode === value} />
                        <span className="flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-1 text-xs font-bold text-brown transition peer-checked:bg-white peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-brown">
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="my-2.5 text-xs leading-5 text-muted">免打扰时段为北京时间 23:00–08:00</p>
                </fieldset>
                <SubmitButton className="w-full" pendingText="正在保存…">保存微信提醒</SubmitButton>
              </form>
            )}
            <PushSettingsCard
              vapidPublicKey={life.vapidPublicKey}
              pushConfigured={life.pushConfigured}
              barkHint={life.barkHint}
              ownEndpointHashes={life.ownEndpointHashes}
            />
          </Card>

          <Card>
            <h2 className="font-black text-brown">回忆备份与版本</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href="/api/export/calendar.ics"
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3.5 py-2 text-xs font-bold text-brown hover:bg-amber-100"
              >
                <CalendarDays className="size-3.5" />
                纪念日日历 (.ics)
              </a>
              <a
                href="/api/export/memories.json"
                className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3.5 py-2 text-xs font-bold text-brown hover:bg-stone-200"
              >
                <Download className="size-3.5" />
                回忆备份 (.json)
              </a>
              <UpdateNotice
                label="查看本版更新说明"
                className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3.5 py-2 text-xs font-bold text-brown hover:bg-stone-200"
              />
            </div>
          </Card>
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
                  <div key={String(label)} className="rounded-2xl bg-amber-50 p-3">
                    <StatIcon className="size-4 text-nailong-deep" />
                    <p className="mt-2 text-xs text-muted">{String(label)}</p>
                    <p className="mt-1 font-black text-brown">{String(value)}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="space-y-4">
            <MotionLevelSwitch />
            <SkyModeSelector />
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
            <LogoutWithPushCleanup />
          </Card>
        </div>
      </div>
    </main>
  );
}
