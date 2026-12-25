"use client";

import type { CSSProperties, ReactNode } from "react";

export type GlassMaterial = "clear" | "tinted";
export type GlassTempo = "default" | "quick";
export type GlassOptics = Record<string, unknown>;
export type Spring = { x: number; v: number };

export function rubberBand(distance: number, dimension: number, constant = 0.55): number {
  if (dimension <= 0 || distance === 0) return 0;
  const abs = Math.abs(distance);
  const sign = distance < 0 ? -1 : 1;
  return sign * ((1 - 1 / ((abs * constant) / dimension + 1)) * dimension);
}

export function stepSpring(
  spring: Spring,
  target: number,
  pace: { omega: number; zeta: number },
  dt: number,
): boolean {
  const step = Math.min(Math.max(dt, 0), 1 / 20);
  const displacement = spring.x - target;
  const force = -pace.omega * pace.omega * displacement - 2 * pace.zeta * pace.omega * spring.v;
  spring.v += force * step;
  spring.x += spring.v * step;
  if (Math.abs(spring.x - target) < 0.0008 && Math.abs(spring.v) < 0.0008) {
    spring.x = target;
    spring.v = 0;
    return false;
  }
  return true;
}

export function GlassLayer({
  material = "clear",
  tint,
  blur,
}: {
  material?: GlassMaterial;
  tint?: number;
  blur?: number;
  live?: boolean;
  pull?: boolean;
  swell?: boolean;
  optics?: GlassOptics;
}) {
  const style: CSSProperties | undefined =
    material === "clear" && (tint !== undefined || blur !== undefined)
      ? {
          backgroundColor: tint !== undefined ? `rgba(255, 255, 255, ${Math.min(1, Math.max(0, tint))})` : undefined,
          backdropFilter: blur !== undefined ? `blur(${Math.max(0, blur)}px) saturate(1.4)` : undefined,
        }
      : undefined;

  return (
    <span
      aria-hidden="true"
      data-glass-ready=""
      className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit]"
      style={style}
    />
  );
}

export function GlassSwap({ children }: { children?: ReactNode }) {
  return <span className="relative z-10 inline-flex items-center gap-2">{children}</span>;
}
