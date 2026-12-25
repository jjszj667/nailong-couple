"use client";
import { useEffect, useRef } from "react";
import { useMotionLevel } from "@/components/fx/motion-preference";
import { motion } from "motion/react";
import { NailongCompanion } from "@/components/nailong-companion";
import { NiwaMotif } from "@/components/ui/niwa-motif";
import { AnimatedNumber } from "@/components/motion/animated-number";

const BURST_STARS = [
  { x: -64, y: -42, color: "#ffca3a", char: "✦" },
  { x: 58, y: -48, color: "#ff8fa3", char: "★" },
  { x: -78, y: 12, color: "#b8a6f0", char: "♥" },
  { x: 74, y: 16, color: "#ffb347", char: "✦" },
  { x: -24, y: -64, color: "#ff8fa3", char: "★" },
  { x: 26, y: -60, color: "#ffca3a", char: "♥" },
];

export function RewardFeedback({ kind, amount, receipt, admin = false }: { admin?: boolean; kind: "normal" | "makeup" | "redeem" | "mood" | "report"; amount?: number; receipt?: string }) {
  const { level } = useMotionLevel();
  const stage = useRef<HTMLDivElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = stage.current;
    const layer = flight.current;
    if (!root || !layer) return;
    const reduced =
      document.documentElement.dataset.motion === "lite" ||
      (document.documentElement.dataset.motion !== "full" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches);
    let replay = false;
    if (receipt) {
      try {
        replay = Boolean(sessionStorage.getItem(`niwa-feedback:${receipt}`));
        sessionStorage.setItem(`niwa-feedback:${receipt}`, "seen");
      } catch { /* Presentation must work with storage blocked. */ }
    }
    if (!replay && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(30);
      } catch { /* Ignore unsupported vibration */ }
    }
    if (reduced || replay || !amount || amount <= 0) { layer.classList.add("finished"); return; }
    const origin = root.getBoundingClientRect();
    const target = document.querySelector<HTMLElement>("[data-wallet-target]")?.getBoundingClientRect();
    const destination = target ?? root.querySelector(".reward-target")?.getBoundingClientRect();
    if (!destination) return;
    const x = origin.left + Math.min(70, origin.width / 4);
    const y = origin.top + origin.height / 2;
    layer.querySelectorAll<SVGElement>("svg").forEach((coin, index) => {
      coin.style.left = `${x + index * 6}px`;
      coin.style.top = `${y}px`;
      coin.style.setProperty("--flight-x", `${destination.left + destination.width / 2 - x}px`);
      coin.style.setProperty("--flight-y", `${destination.top + destination.height / 2 - y}px`);
    });
    const timer = setTimeout(() => layer.classList.add("finished"), 1500);
    return () => clearTimeout(timer);
  }, [receipt, amount]);
  const title =
    kind === "makeup"
      ? "这一餐，补上啦。"
      : kind === "redeem"
        ? "快乐已经在路上。"
        : kind === "mood"
          ? "这一刻的你，被好好收藏。"
          : kind === "report"
            ? amount && amount > 0
              ? `报备成功！+${amount} 奶龙币`
              : "报备已提交！"
            : "好好吃饭，值得奖励！";
  const subtitle =
    kind === "makeup"
      ? "补签不计为有效签到，也不会撤回已经发生的扣币。"
      : kind === "redeem"
        ? "奶龙币已保留，等管理员确认后再完成兑换。"
        : kind === "report"
          ? amount && amount > 0
            ? "随时报备的好习惯，让想念更安心。"
            : admin ? "管理员报备不参与奖励。" : "今日报备奖励已满，明天继续哦～"
          : "每一点认真，都让今天更闪亮。";
  return <motion.div ref={stage} initial={{ opacity: 0, scale: 0.94, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 340, damping: 22 }} className="feedback-stage relative overflow-visible" data-kind={kind}><NailongCompanion pose={kind === "makeup" ? "chef" : kind === "mood" ? "cuddle" : kind === "report" ? "snap" : "yes"} className="feedback-character" /><div className="feedback-copy"><h2>{title}</h2><p>{subtitle}</p></div>{amount !== undefined && amount > 0 && <span className="reward-target"><NiwaMotif kind="coin" />+<AnimatedNumber value={amount} /><span className="text-xs">枚</span></span>}<div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">{level === "full" && BURST_STARS.map((star, idx) => (<motion.span key={idx} initial={{ opacity: 0, scale: 0.3, x: 0, y: 0 }} animate={{ opacity: [0, 1, 0], scale: [0.4, 1.35, 0.7], x: star.x, y: star.y, rotate: idx % 2 === 0 ? 120 : -120 }} transition={{ duration: 0.95, delay: idx * 0.04, ease: "easeOut" }} style={{ color: star.color }} className="absolute left-1/2 top-1/2 text-base font-black">{star.char}</motion.span>))}</div><div ref={flight} className="reward-flight" aria-hidden="true">{Array.from({ length: kind === "makeup" ? 2 : 5 }, (_, index) => <NiwaMotif key={index} kind="coin" />)}</div></motion.div>;
}
