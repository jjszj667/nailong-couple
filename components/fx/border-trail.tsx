"use client";

import { motion } from "motion/react";
import { useMotionLevel } from "@/components/fx/motion-preference";
import { cn } from "@/lib/utils";

/**
 * 沿容器圆角边框持续流动的流光段（参照 Motion Primitives Border Trail）。
 * 父元素需设置 `position: relative` 与 `overflow: hidden`。
 */
export function BorderTrail({
  className,
  size = 64,
  duration = 4.2,
  delay = 0,
}: {
  className?: string;
  size?: number;
  duration?: number;
  delay?: number;
}) {
  const { level } = useMotionLevel();
  if (level === "lite") return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] border-2 border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
    >
      <motion.div
        className={cn(
          "aspect-square rounded-full bg-[radial-gradient(circle,#fff9d6_0%,#ffcf40_38%,#ff8fa3_72%,transparent_100%)]",
          className,
        )}
        style={{
          width: size,
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
        }}
        animate={{ offsetDistance: ["0%", "100%"] }}
        transition={{
          repeat: Infinity,
          duration,
          delay,
          ease: "linear",
        }}
      />
    </div>
  );
}
