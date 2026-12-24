"use client";

import { useEffect, useRef, useState } from "react";
import { PlaybackSwitch, usePlayback } from "@/components/glass/playback";
import Image from "next/image";
import { Heart } from "lucide-react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { companionCanAnimate, mobileCompanionPoses, nextCompanionStep } from "@/lib/companion-motion";
import { NiwaMotif } from "@/components/ui/niwa-motif";

export const lagoonPoses = {
  map: { label: "拿着地图的奶龙", message: "下一站，去哪里？" },
  treasure: { label: "抱着奶龙币的奶龙", message: "小小的快乐，攒起来。" },
  surprise: { label: "从礼盒里探头的奶龙", message: "给你一个惊喜！" },
  dream: { label: "枕着星星睡着的奶龙", message: "做个好梦。" },
  bubbles: { label: "吹泡泡的奶龙", message: "送你一串彩色泡泡。" },
  book: { label: "戴眼镜读书的奶龙", message: "今天的故事，写到哪儿了？" },
  hello: { label: "抬脚挥手的奶龙", message: "今天也在等你回来。" },
  cuddle: { label: "捧着爱心的奶龙", message: "今天的爱心，给你。" },
  proud: { label: "抱着手臂的奶龙", message: "今天的你也很棒！" },
  yes: { label: "举着绿勾的奶龙", message: "做得好！" },
  no: { label: "举着红叉的奶龙", message: "再试一次吧。" },
  pillow: { label: "抱着枕头的奶龙", message: "今晚要睡个好觉。" },
  rest: { label: "侧躺托腮的奶龙", message: "一起发会儿呆吧。" },
  letter: { label: "送来情书的奶龙", message: "有一句话想说给你听。" },
  snap: { label: "眨眼拍照的奶龙", message: "把这一刻留下来吧。" },
  rice: { label: "端着荷包蛋饭的奶龙", message: "好好吃饭，慢慢来。" },
  date: { label: "抱着粉色日历的奶龙", message: "每一个日子我都记得。" },
  cheer: { label: "开心跳起来的奶龙", message: "给你一颗小星星！" },
};
const poses = {
  ...lagoonPoses,
  dance: { label: "张开双手跳舞的奶龙", message: "快乐摇一摇，今天也要元气满满。" },
  balloon: { label: "举着爱心气球打招呼的奶龙", message: "把喜欢，轻轻送到你身边。" },
  raincoat: { label: "穿着小雨衣撑伞的奶龙", message: "晴天雨天，都想和你一起走。" },
  chef: { label: "戴厨师帽捧着饭碗的奶龙", message: "开饭啦，认真吃饭的人最可爱。" },
  gardener: { label: "抱着向日葵的园艺奶龙", message: "把日子种成花，慢慢等它盛开。" },
  stargaze: { label: "戴睡帽抱着星星的奶龙", message: "今天辛苦啦，给你一颗温柔的星星。" },
  camera: { label: "举起相机眨眼的奶龙", message: "咔嚓！把今天的可爱留下来。" },
  gift: { label: "捧着礼物惊喜的奶龙", message: "这一份开心，专门留给你。" },
  calendar: { label: "抱着爱心日历的奶龙", message: "每一个特别的日子，我都记得。" },
  travel: { label: "背着小背包出发的奶龙", message: "下一站，也想和你一起去。" },
  journal: { label: "认真写日记的奶龙", message: "今天的故事，从一句话开始。" },
  celebrate: { label: "举起星星奖杯的奶龙", message: "为认真生活的你，颁个小奖！" },
  wave: { label: "挥手打招呼的奶龙", message: "今天的小快乐，也要好好收藏。" },
  love: { label: "抱着爱心的奶龙", message: "给你一个抱抱，今天也辛苦啦。" },
  meal: { label: "捧着饭碗的奶龙", message: "好好吃饭，是照顾自己的第一步。" },
  sleep: { label: "闭眼休息的奶龙", message: "慢一点也没关系，我陪着你。" },
};
export type NailongPose = keyof typeof poses;

export function NailongCompanion({ pose = "wave", className, interactive = false, autoplay = false, priority = false }: {
  pose?: NailongPose;
  className?: string;
  interactive?: boolean;
  autoplay?: boolean;
  priority?: boolean;
}) {
  const [step, setStep] = useState(0);
  const enabled = usePlayback();
  const paused = autoplay && !enabled;
  const swipe = useRef<{x: number; y: number} | null>(null);
  const swiped = useRef(false);
  const root = useRef<HTMLDivElement & HTMLSpanElement>(null);
  const choices: NailongPose[] = autoplay
    ? ["bubbles", "cheer", "letter", "cuddle", "map", "hello", "surprise", "rice", "proud", "snap", "pillow", "rest", "date", "treasure", "book", "dream", ...mobileCompanionPoses]
    : Object.keys(poses) as NailongPose[];
  const cycle = [pose, ...choices.filter(item => item !== pose)];
  const current = cycle[step % cycle.length];
  const lagoon = Object.hasOwn(lagoonPoses, current);
  const imageFolder = lagoon ? "lagoon-poses" : (mobileCompanionPoses as readonly string[]).includes(current) ? "mobile-v4" : null;
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer);
      const awake = companionCanAnimate(visible, document.hidden, reduced.matches || document.documentElement.dataset.motion === "lite", paused);
      node.dataset.awake = String(awake);
      if (awake && autoplay && interactive) timer = setInterval(() => setStep(value => nextCompanionStep(value, cycle.length)), 6000);
    };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }, { threshold: .15 });
    if (observer) observer.observe(node);
    else visible = true;
    sync();
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    window.addEventListener("niwa-motion-change", sync);
    return () => {
      clearInterval(timer);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      window.removeEventListener("niwa-motion-change", sync);
    };
  }, [autoplay, interactive, paused, cycle.length]);
  const art = <span key={current} className={cn("nailong-art", `nailong-${current}`, imageFolder && "nailong-mobile-art", lagoon && "lagoon-art", ["camera", "gift", "calendar", "travel", "journal", "celebrate"].includes(current) && "nailong-feature-art")} role={interactive ? undefined : "img"} aria-label={interactive ? undefined : poses[current].label} aria-hidden={interactive || undefined}>{imageFolder && <Image unoptimized src={`/nailong/${imageFolder}/${current}.webp`} width={512} height={512} alt="" loading={priority ? "eager" : "lazy"} />}</span>;
  const accents = <span className="companion-accents" aria-hidden="true"><NiwaMotif className="companion-spark" /><Heart className="companion-heart" fill="currentColor" /><span className="companion-ground" /></span>;
  if (!interactive) return <span ref={root} data-awake="false" data-pose={current} className={cn("nailong-figure", className)}>{accents}{art}</span>;
  return (
    <div ref={root} data-awake="false" data-pose={current} className={cn("nailong-play", autoplay && "companion-autoplay", className)}>
      <button type="button" className="nailong-figure"
        onPointerDown={event => {
          swiped.current = false;
          swipe.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerCancel={() => { swipe.current = null; }}
        onPointerUp={event => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = event.clientX - start.x;
          if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
          swiped.current = true;
          setStep(value => (value + (dx < 0 ? 1 : -1) + cycle.length) % cycle.length);
        }}
        onKeyDown={event => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          setStep(value => (value + (event.key === "ArrowRight" ? 1 : -1) + cycle.length) % cycle.length);
        }}
        onClick={event => {
          if (swiped.current && event.detail) return;
          setStep(value => nextCompanionStep(value, cycle.length));
          if (document.documentElement.dataset.motion !== "lite" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
            event.currentTarget.animate([
              { scale: "1.06 .91" }, { translate: "0 -6px", scale: ".98 1.03", offset: .45 }, { translate: "0 0", scale: "1" },
            ], { duration: 300, easing: "ease-out" });
          }
        }} aria-label={`${poses[current].label}，点击切换动作`}>
        {accents}{art}
        <span key={step} className="pose-burst" aria-hidden="true"><i /><i /><i /><i /></span>
      </button>
      <div className="pose-controls">
        <span key={current} className="nailong-caption">{step ? poses[current].message : "戳戳我，换个动作"}</span>
        {autoplay && <PlaybackSwitch />}
      </div>
    </div>
  );
}

export function RouteCompanion({ className }: { className?: string }) {
  const pathname = usePathname();
  const section = pathname.split('/').filter(Boolean).filter((part) => part !== 'admin')[0];
  const routePoses: Record<string, NailongPose> = {
    checkin: "rice", checkins: "rice", moods: "cuddle", shop: "surprise", products: "surprise",
    orders: "proud", mysteries: "surprise", wishes: "letter", calendar: "date", memories: "snap",
    storage: "snap", story: "book", daily: "rest", places: "map", achievements: "cheer",
    wallet: "treasure", profile: "pillow", settings: "pillow", announcements: "letter", releases: "bubbles",
  };
  return <NailongCompanion pose={routePoses[section] ?? 'hello'} className={className} />;
}
