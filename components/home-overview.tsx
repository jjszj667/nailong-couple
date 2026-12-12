import Link from "next/link";
import { CalendarDays, Check, ChevronRight, Heart, MoonStar, Soup, Sun } from "lucide-react";
import { BirthdaySurprise } from "@/components/birthday-surprise";
import { NailongCompanion } from "@/components/nailong-companion";
import { GlassLink } from "@/components/glass/link";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Card } from "@/components/ui/card";
import { Coin } from "@/components/ui/coin";
import { MediaImage } from "@/components/ui/media-image";
import { getCheckinWindow } from "@/lib/checkin-windows";
import { formatDate } from "@/lib/utils";

type Meal = {
  done: boolean;
  checkin?: { signed_url?: string | null; created_at: string; checkin_kind?: string | null } | null;
};
type OverviewProps = {
  nickname: string;
  today: string;
  total: number;
  income: number;
  admin: boolean;
  partner?: string;
  days?: number | null;
  relationship?: string;
  event?: { title: string; occurrence: string; daysAway: number } | null;
  extra: number;
  otherToday: number;
  meals: Meal[];
  moodRecorded?: boolean;
};

function calendar(date: string) {
  return `/calendar?month=${date.slice(0, 7)}&date=${date}#day-${date}`;
}

export function HomeOverview({
  nickname, today, total, income, admin, partner, days, relationship, event, extra, otherToday, meals, moodRecorded,
}: OverviewProps) {
  const count = meals.filter(meal => meal.done).length;
  const special = event?.daysAway === 0;
  const date = new Date(today + "T12:00:00+08:00");
  const dayLabel = date.toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai", month: "long", day: "numeric", weekday: "long" }).replace("星期", "  星期");
  return <>
    <BirthdaySurprise>
      <section className="home-hero" data-special={special}>
        <div className="home-copy">
          <Link href={calendar(today)} data-entry="home-today" data-journey={`calendar-${today}`} className="home-date">
            <CalendarDays size={17} /><time dateTime={today} data-journey-mark>{dayLabel}</time>
          </Link>
          <h1>{special ? event.title : `嗨，${nickname}`}<Heart aria-hidden="true" /></h1>
          {days ? (
            <p className="together">{relationship || "在一起"}的第 <strong><AnimatedNumber value={days} /></strong> 天</p>
          ) : admin ? (
            <Link href="/admin/settings" className="home-date">设置纪念起始日 <ChevronRight size={16} /></Link>
          ) : null}
        </div>
        <div className="home-actions">
          <GlassLink href="/checkin" data-journey="checkin" data-entry="home-meal">
            <Soup />{admin ? "查看她的签到" : count === 2 ? "查看签到" : "去签到"}
          </GlassLink>
          <Link href="#mood" className="mood-link" data-entry="home-mood" data-journey="mood">
            <Heart />{moodRecorded ? "我的心情" : "记心情"}
          </Link>
        </div>
        <NailongCompanion pose={special ? "cheer" : "cuddle"} interactive autoplay priority className="hero-companion" />
      </section>
    </BirthdaySurprise>

    <section className="home-summary" aria-label="今日概览">
      <Card className="meal-glass">
        <div className="summary-title">
          <h2>{admin ? `${partner || "她"}的签到` : "今日签到"}</h2>
          {admin ? <span>{count} / 2 餐</span> :
            <Link href="/wallet" aria-label={`奶龙币总额 ${total}，今日获得 ${income}`} className="balance-drop" data-journey="wallet-total" data-entry="home-balance">
              {income > 0 && <small>今日 +{income}</small>}
              <span data-wallet-target data-journey-mark aria-label={total.toLocaleString("zh-CN")}><Coin value={total} /></span>
              <ChevronRight size={15} />
            </Link>}
        </div>
        <Link href="/checkin" className="meal-slots" data-entry="today-meal" data-journey="checkin">
          {meals.map(({done, checkin}, i) => {
            const label = i ? "晚餐" : "午餐";
            const Icon = i ? MoonStar : Sun;
            const time = getCheckinWindow(i ? "dinner" : "lunch",date).timeLabel.replace("每天 ", "");
            return <div key={label} data-done={done}>
              {admin && checkin?.signed_url
                ? <MediaImage src={checkin.signed_url} alt={label + "签到照片"} className="meal-thumb" />
                : <span className="meal-icon"><Icon size={21} /></span>}
              <div>
                <b>{label}</b>
                <span>{done ? <><Check size={14} />{checkin?.checkin_kind === "makeup" ? "已补签" : "已签到"}</> : "未签到"}</span>
                <small>{checkin ? formatDate(checkin.created_at, true) : time}</small>
              </div>
            </div>;
          })}
        </Link>
      </Card>
      <Card className="days-glass">
        <div className="summary-title">
          <h2>{special ? "今天的纪念日" : event && event.daysAway < 0 ? "最近的纪念日" : "下个纪念日"}</h2>
          <Link href="/calendar" data-entry="home-calendar" data-journey="calendar">
            {otherToday || extra ? `另有 ${otherToday || extra} 个` : "日历"}<ChevronRight size={15} />
          </Link>
        </div>
        {event ? <Link className="next-date" href={calendar(event.occurrence)} data-entry="home-anniversary" data-journey={`calendar-${event.occurrence}`}>
          <span className="date-leaf" data-journey-mark aria-label={formatDate(event.occurrence)}>
            <span>{Number(event.occurrence.slice(5,7))} 月</span>
            <b>{event.occurrence.slice(-2)}</b>
          </span>
          <span><b>{event.title}</b>
            <small>{special ? "就是今天" : event.daysAway < 0 ? `已过 ${-event.daysAway} 天` : `还有 ${event.daysAway} 天`}</small>
          </span>
        </Link> : <Link href="/calendar" className="next-date"><CalendarDays />添加特别日子 <ChevronRight size={16} /></Link>}
      </Card>
    </section>
  </>;
}
