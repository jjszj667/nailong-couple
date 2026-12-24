"use client";

import { motion, useMotionTemplate, type MotionValue } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * 跟随鼠标的柔和聚光灯高光层（零 React 重渲染，直接由 MotionValue 驱动）。
 */
export function Spotlight({
  mouseX,
  mouseY,
  size = 240,
  className,
}: {
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
  size?: number;
  className?: string;
}) {
  const background = useMotionTemplate`radial-gradient(${size}px circle at ${mouseX}px ${mouseY}px, rgba(255, 224, 128, 0.34), rgba(255, 168, 192, 0.14) 48%, transparent 78%)`;

  return (
    <motion.div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/tilt:opacity-100",
        className,
      )}
      style={{ background }}
    />
  );
}
