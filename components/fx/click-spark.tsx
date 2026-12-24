"use client";

import { useEffect, useRef } from "react";
import { useMotionLevel } from "@/components/fx/motion-preference";

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  shape: "star" | "heart" | "dot";
  born: number;
  life: number;
};

const PALETTE = ["#ffca3a", "#ff8fa3", "#b8a6f0", "#ffb347", "#ffe484"];

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? r : r * 0.42;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.45);
  ctx.bezierCurveTo(-r * 1.1, -r * 0.3, -r * 0.6, -r * 1.25, 0, -r * 0.45);
  ctx.bezierCurveTo(r * 0.6, -r * 1.25, r * 1.1, -r * 0.3, 0, r * 0.45);
  ctx.closePath();
  ctx.fill();
}

export function ClickSpark() {
  const { level } = useMotionLevel();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (level === "lite") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sparks: Spark[] = [];
    let rafId = 0;
    let running = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const tick = (now: number) => {
      if (document.hidden) {
        running = false;
        return;
      }
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const age = now - s.born;
        if (age >= s.life) {
          sparks.splice(i, 1);
          continue;
        }
        const progress = age / s.life;
        const alpha = 1 - progress * progress;
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.08;
        s.vx *= 0.97;
        s.rotation += s.vRot;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);
        ctx.fillStyle = s.color;
        const scale = 1 - progress * 0.45;
        const r = s.size * scale;
        if (s.shape === "star") drawStar(ctx, r);
        else if (s.shape === "heart") drawHeart(ctx, r);
        else {
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (sparks.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const spawn = (x: number, y: number) => {
      if (document.hidden) return;
      const now = performance.now();
      const count = 9;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 1.6 + Math.random() * 2.8;
        const shape = i % 3 === 0 ? "heart" : i % 3 === 1 ? "star" : "dot";
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          size: 4.5 + Math.random() * 3.5,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.16,
          color: PALETTE[i % PALETTE.length],
          shape,
          born: now,
          life: 480 + Math.random() * 220,
        });
      }
      if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button > 0) return;
      spawn(event.clientX, event.clientY);
    };

    const pause = () => {
      if (!document.hidden) return;
      window.cancelAnimationFrame(rafId);
      running = false;
      sparks.length = 0;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
    document.addEventListener("visibilitychange", pause);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [level]);

  if (level === "lite") return null;

  return (
    <canvas
      ref={canvasRef}
      data-glass-skip=""
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] size-full"
    />
  );
}
