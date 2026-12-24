"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useMotionLevel } from "@/components/fx/motion-preference";
import { cn } from "@/lib/utils";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function SlidingDigit({ digit, index }: { digit: number; index: number }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const target = mounted ? digit : (digit + 6) % 10;

  return (
    <span
      aria-hidden="true"
      className="relative inline-block h-[1.15em] w-[0.66em] overflow-hidden align-baseline leading-[1.15em]"
    >
      <motion.span
        initial={false}
        animate={{ y: `${-target * 10}%` }}
        transition={{
          type: "spring",
          stiffness: 240,
          damping: 22,
          mass: 0.8,
          delay: Math.min(index * 0.03, 0.18),
        }}
        className="absolute inset-x-0 top-0 flex flex-col items-center"
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex h-[1.15em] shrink-0 items-center justify-center leading-[1.15em] tabular-nums"
          >
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/**
 * 逐位弹簧滚动数字（参照 Motion Primitives Sliding Number）。
 */
export function SlidingNumber({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const { level } = useMotionLevel();
  const formatted = Number.isFinite(value)
    ? value.toLocaleString("zh-CN")
    : String(value);

  if (level === "lite") {
    return (
      <span className={cn("tabular-nums", className)} aria-label={formatted}>
        {formatted}
      </span>
    );
  }

  const chars = Array.from(formatted);

  return (
    <span
      className={cn("inline-flex items-baseline tabular-nums", className)}
      aria-label={formatted}
    >
      {chars.map((char, idx) => {
        if (char >= "0" && char <= "9") {
          return (
            <SlidingDigit
              key={`digit-${chars.length - idx}`}
              digit={Number(char)}
              index={idx}
            />
          );
        }
        return (
          <span key={`sep-${idx}`} aria-hidden="true" className="inline-block">
            {char}
          </span>
        );
      })}
    </span>
  );
}
