import { FeatureHero } from "@/components/feature-hero";
import { MealRoulette } from "@/components/meal-roulette";
import { BorderTrail } from "@/components/fx/border-trail";
import { InViewItem, InViewStagger } from "@/components/fx/in-view-stagger";
import { TextEffect } from "@/components/fx/text-effect";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Camera, Check, ChevronDown, Moon, Plus, Sun } from "lucide-react";
import { submitCheckinAction } from "@/app/actions";
import { getAdminPartnerCheckinData, getCheckinPageData } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Coin } from "@/components/ui/coin";
import { Flash } from "@/components/ui/flash";
import { MediaImage } from "@/components/ui/media-image";
import { SubmitButton } from "@/components/ui/submit-button";
import { ImagePicker } from "@/components/image-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { getCheckinWindow } from "@/lib/checkin-windows";
import { makeupReward, completedByNormal } from "@/lib/checkin-rules";
import { dateInShanghai } from "@/lib/life";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "签到情况" };

export default async function CheckinPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; feedback?: string; earned?: string; receipt?: string }> }) {
  const [{ profile }, flash] = await Promise.all([requireUser(), searchParams]);

  if (profile.role === "admin") {
    const data = await getAdminPartnerCheckinData();
    const meals = [
      {
        type: "lunch",
        label: "午间签到",
        icon: Sun,
        checkin: data.todayCheckins.find((item) => item.type === "lunch"),
      },
      {
        type: "dinner",
        label: "晚间签到",
        icon: Moon,
        checkin: data.todayCheckins.find((item) => item.type === "dinner"),
      },
    ] as const;
    const completed = meals.filter((item) => item.checkin).length;
    const earlierCheckins = data.recentCheckins.filter(
      (item) => item.checkin_date !== data.today,
    );

    return (
      <main data-feature="checkin" className="page-shell feature-page py-7 sm:py-10">
        <FeatureHero feature="checkin">
          <h1><TextEffect preset="blur">{data.partner ? `${data.partner.nickname}的签到` : "她的签到"}</TextEffect></h1>
          <p>管理员仅可查看签到和照片。</p>
        </FeatureHero>
        <Flash {...flash} />
        <MealRoulette savedPlaces={data.foodPlaces} />

        {!data.partner ? (
          <EmptyState icon={Camera} title="还没有找到对方账户" description="请先在管理设置中配置关系双方。" />
        ) : (
          <>
            <section className="checkin-stats">
              <Card className="py-4">
                <p className="text-xs text-muted">今日进度</p>
                <p className="mt-2 text-xl font-black text-brown"><AnimatedNumber value={completed} /> / 2 餐</p>
              </Card>
              <Card className="py-4">
                <p className="text-xs text-muted">连续缺卡</p>
                <p className="mt-2 text-xl font-black text-brown"><AnimatedNumber value={data.missedStreak} /> 天</p>
              </Card>
              <Card className="py-4">
                <p className="text-xs text-muted">本月完整签到</p>
                <p className="mt-2 text-xl font-black text-brown"><AnimatedNumber value={data.monthCompleteDays} /> 天</p>
              </Card>
            </section>

            <section className="meal-grid grid gap-5 lg:grid-cols-2">
              {meals.map(({ type, label, icon: Icon, checkin }) => (
                <Card key={type} data-meal={type} className={checkin ? "border-green-200 bg-green-50/80" : "border-amber-200 bg-amber-50/70"}>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={`flex size-11 items-center justify-center rounded-2xl ${checkin ? "bg-green-600 text-white" : "bg-white text-nailong-deep"}`}>
                        <Icon className="size-5" />
                      </span>
                      <div>
                        <h2 className="font-black text-brown">{label}</h2>
                        <p className="mt-1 text-xs text-muted">
                          {checkin ? formatDate(checkin.created_at, true) : "今天还没有完成"}
                        </p>
                      </div>
                    </div>
                    {checkin ? (
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-green-700">
                        {checkin.checkin_kind === "makeup" ? "已补签" : "已完成"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-muted">未签到</span>
                    )}
                  </div>
                  {checkin ? (
                    <a href={checkin.signed_url || "#"} target="_blank" rel="noreferrer">
                      <MediaImage
                        src={checkin.signed_url}
                        alt={`${data.partner.nickname}${label}照片`}
                        className="aspect-[4/3] w-full rounded-3xl"
                      />
                    </a>
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center rounded-3xl border border-dashed border-amber-200 bg-white/70 text-center">
                      <div>
                        <Camera className="mx-auto size-7 text-nailong-deep" />
                        <p className="mt-2 text-sm font-semibold text-muted">等她留下今天的照片</p>
                      </div>
                    </div>
                  )}
                </Card>
              ))}
            </section>

            <section className="mt-8">
              <div className="mb-4">
                <p className="text-xs font-bold text-nailong-deep">RECENT PHOTOS</p>
                <h2 className="mt-1 text-xl font-black text-brown">最近的签到照片</h2>
              </div>
              {earlierCheckins.length ? (
                <InViewStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {earlierCheckins.slice(0, 12).map((item) => (
                    <InViewItem key={item.id}>
                      <Card interactive className="p-3">
                        <a href={item.signed_url || "#"} target="_blank" rel="noreferrer">
                          <MediaImage
                            src={item.signed_url}
                            alt={`${data.partner.nickname}签到照片`}
                            className="aspect-[4/3] w-full rounded-2xl"
                          />
                        </a>
                        <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-3">
                          <div>
                            <p className="font-bold text-brown">{formatDate(item.checkin_date)}</p>
                            <p className="mt-1 text-xs text-muted">
                              {item.type === "lunch" ? "午间" : "晚间"} · {item.checkin_kind === "makeup" ? "补签" : "正常签到"}
                            </p>
                          </div>
                          <Check className="size-4 text-green-700" />
                        </div>
                      </Card>
                    </InViewItem>
                  ))}
                </InViewStagger>
              ) : (
                <EmptyState icon={Camera} title="还没有更早的签到照片" description="每一餐留下的记录，都会慢慢出现在这里。" />
              )}
            </section>
          </>
        )}
      </main>
    );
  }

  const data = await getCheckinPageData();
  const value = (key: string) => data.settings.find((item) => item.key === key)?.value ?? 0;
  const todayMakeups = data.todayCheckins.filter((item) => item.checkin_kind === "makeup").length;
  const yesterday = new Date(new Date(`${data.today}T12:00:00+08:00`).getTime() - 86_400_000).toISOString().slice(0, 10);
  const accountStart = dateInShanghai(new Date(data.profile.created_at));
  const todayValid = completedByNormal(data.todayCheckins.map((item) => item.checkin_kind));
  const missedStreak = todayValid ? 0 : (data.settlementState?.consecutive_missed ?? 0);
  const now = new Date();
  const meals = [
    { type: "lunch", checkin: data.todayCheckins.find((item) => item.type === "lunch"), reward: value("lunch_reward"), icon: Sun, window: getCheckinWindow("lunch", now) },
    { type: "dinner", checkin: data.todayCheckins.find((item) => item.type === "dinner"), reward: value("dinner_reward"), icon: Moon, window: getCheckinWindow("dinner", now) },
  ] as const;
  function priority(meal: typeof meals[number]) {
    if (meal.checkin) return 3;
    if (meal.window.isOpen) return 0;
    return meal.window.isMakeup ? 1 : 2;
  }
  const orderedMeals = [...meals].sort((a, b) => priority(a) - priority(b));
  const settlements = new Map(data.dailyResults.map(day => [day.checkin_date, day]));
  const historyDates = Array.from(new Set([
    ...settlements.keys(), ...data.checkins.map(item => item.checkin_date),
  ])).sort().reverse();

  return (
    <main data-feature="checkin" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="checkin">
        <h1><TextEffect preset="blur">每日签到</TextEffect></h1>
        <div className="shop-balance" data-wallet-target>可用 <Coin value={data.wallet?.available_balance ?? 0} /></div>
      </FeatureHero>
      <Flash {...flash} />
      <MealRoulette savedPlaces={data.foodPlaces} />

      <section className="meal-grid grid items-start lg:grid-cols-2" aria-label="签到与结算">
        {orderedMeals.map(({ type, checkin, reward, icon: Icon, window }) => {
          const label = type === "lunch" ? "午餐" : "晚餐";
          const heading = (
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-amber-100 text-nailong-deep">
                <Icon size={20} />
              </span>
              <span className="grid gap-0.5">
                <strong className="text-base">{label}</strong>
                <span className="text-xs font-medium text-muted">{window.timeLabel}</span>
              </span>
            </span>
          );
          const upload = !checkin && !window.isBeforeWindow && (
            <form className="mt-4" action={submitCheckinAction}>
              <input type="hidden" name="type" value={type} />
              <input type="hidden" name="request_id" value={crypto.randomUUID()} />
              {window.isMakeup && (
                <p className="mb-3 text-sm text-muted">当天第二次补签无奖励，补签不计入有效签到。</p>
              )}
              <ImagePicker required purpose="checkin" label={`上传${window.shortLabel.slice(0, 2)}照片`} />
              <div className="relative mt-4 overflow-hidden rounded-full">
                <BorderTrail size={68} duration={3.4} />
                <SubmitButton className="w-full" pendingText="正在保存照片和奖励…">{window.isMakeup ? `补签${label}` : `完成${window.shortLabel}`}</SubmitButton>
              </div>
            </form>
          );
          return (
            <Card key={type} data-meal={type}
              className={window.isOpen && !checkin ? "overflow-hidden lg:row-span-3" : "overflow-hidden"}>
              {checkin ? (
                <div className="flex items-center justify-between gap-2">
                  {heading}
                  <span className="flex items-center gap-1 text-sm font-bold text-green-700">
                    <Check size={16} />{checkin.checkin_kind === "makeup" ? "已补签" : "已完成"} +{checkin.reward_amount}
                  </span>
                </div>
              ) : window.isMakeup ? (
                <details className="meal-makeup">
                  <summary className="flex cursor-pointer items-center justify-between gap-2">
                    {heading}
                    <span className="flex items-center gap-1 text-sm font-bold text-nailong-deep">
                      补签 +{makeupReward(reward, todayMakeups)} <ChevronDown size={16} />
                    </span>
                  </summary>
                  {upload}
                </details>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    {heading}
                    <span className="text-sm font-bold text-nailong-deep">
                      {window.isOpen ? `准时签到 +${reward}` : "到点刷新签到"}
                    </span>
                  </div>
                  {upload}
                </>
              )}
            </Card>
          );
        })}
        <Card className="py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <strong>{todayValid ? "今日已完成" : data.dailyResults.some(day => day.checkin_date === data.today) ? "今日缺卡" : "今日待结算"}</strong>
            {missedStreak > 0 && <span className="text-muted">连续缺卡 {missedStreak} 天</span>}
            <span className="flex items-center gap-1">今日获得 <Coin value={data.todayIncome} /></span>
          </div>
          <details className="journal-details mt-3 border-t border-line pt-2">
            <summary>签到与结算规则 <ChevronDown size={18} /></summary>
            <p className="mt-2 text-sm leading-6 text-muted">
              一餐准时签到即算完成，两餐都准时再奖励 {value("daily_complete_reward")} 枚。补签不计入有效签到。
              连续缺卡第 1 天不扣，第 2 天扣 3 枚，第 3 天扣 4 枚，此后每天最多扣 5 枚，余额不足只扣现有余额。
            </p>
          </details>
        </Card>
        {accountStart <= yesterday && <Card className="py-3">
          <details className="journal-details"><summary>补签之前的日期 <Plus size={18} /></summary>
          <p className="mt-1 text-sm leading-6 text-muted">只能补签账户创建后的日期。历史补签按当日第一次半额、第二次零奖励处理，不改变已结算的缺卡和扣币。</p>
          <form action={submitCheckinAction} className="mt-4 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="request_id" value={crypto.randomUUID()} />
            <label className="text-sm font-semibold text-brown">补签日期
              <input className="field mt-2" type="date" name="checkin_date" min={accountStart} max={yesterday} defaultValue={yesterday} required />
            </label>
            <label className="text-sm font-semibold text-brown">餐次
              <select className="field mt-2" name="type"><option value="lunch">午间</option><option value="dinner">晚间</option></select>
            </label>
            <div className="sm:col-span-2"><ImagePicker required purpose="checkin" label="上传补签照片" /></div>
            <SubmitButton className="sm:col-span-2" pendingText="正在保存补签…">提交历史补签</SubmitButton>
          </form></details>
        </Card>}
      </section>
      <Card className="mt-4">
        <details className="journal-details">
          <summary>近期签到与结算记录 <ChevronDown size={18} /></summary>
          <div className="mt-3 divide-y divide-line text-sm">
            {historyDates.map(date => {
              const day = settlements.get(date);
              return (
                <div key={date} className="space-y-1.5 py-3">
                  <div className="flex flex-wrap justify-between gap-2 font-bold">
                    <span>{formatDate(date)}</span>
                    {day && <span>{day.status === "completed" ? "已完成" : `缺卡 · 连续 ${day.consecutive_missed} 天`}</span>}
                  </div>
                  {data.checkins.filter(item => item.checkin_date === date).map(item => (
                    <p key={item.id} className="flex justify-between text-muted">
                      <span>{item.type === "lunch" ? "午餐" : "晚餐"} · {item.checkin_kind === "normal" ? "准时签到" : "补签"}</span>
                      <span>+{item.reward_amount} 枚</span>
                    </p>
                  ))}
                  {day && <p className="text-xs text-muted">{day.planned_deduction
                    ? `应扣 ${day.planned_deduction} 枚，实际扣 ${day.actual_deduction} 枚` : "本日不扣币"}</p>}
                </div>
              );
            })}
            {!historyDates.length && <p className="text-muted">还没有签到或结算记录。</p>}
          </div>
        </details>
      </Card>
    </main>
  );
}
