"use client";

import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { GlassLayer, type GlassMaterial, type GlassOptics } from "./glass-layer";

export type GlassCardProps = {
  children?: ReactNode;
  material?: GlassMaterial;
  tint?: number;
  blur?: number;
  live?: boolean;
  optics?: GlassOptics;
  className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "children" | "className">;

const SHADOW = "0 14px 32px rgba(72, 52, 24, 0.08)";

export function GlassCard({
  children,
  material = "clear",
  tint = 0.85,
  blur = 8,
  className = "",
  style,
  ...rest
}: GlassCardProps) {
  const corners = /(^|\s)!?rounded-/.test(className) ? "" : "rounded-[28px]";
  const look: CSSProperties =
    material === "clear"
      ? {
          backgroundColor: `rgba(255, 255, 255, ${Math.min(1, Math.max(0, tint))})`,
          backdropFilter: `blur(${Math.max(0, blur)}px) saturate(1.4)`,
          boxShadow: SHADOW,
        }
      : { boxShadow: SHADOW };

  return (
    <div
      data-glass-host=""
      className={`relative isolate ${corners} ${material === "clear" ? "border border-white/70 text-neutral-900" : ""} ${className}`}
      style={{ ...look, ...style }}
      {...rest}
    >
      <GlassLayer material={material} />
      {children}
    </div>
  );
}

export default GlassCard;
