"use client";

import { motion } from "motion/react";
import { useMotionLevel } from "@/components/fx/motion-preference";
import { cn } from "@/lib/utils";

export type TextPreset = "blur" | "slide" | "bounce";

const presets: Record<
  TextPreset,
  {
    hidden: { opacity: number; y: number; scale?: number; filter?: string };
    visible: { opacity: number; y: number; scale?: number; filter?: string };
  }
> = {
  blur: {
    hidden: { opacity: 0, y: 12, filter: "blur(8px)" },
    visible: { opacity: 1, y: 0, filter: "blur(0px)" },
  },
  slide: {
    hidden: { opacity: 0, y: 18 },
    visible: { opacity: 1, y: 0 },
  },
  bounce: {
    hidden: { opacity: 0, y: 16, scale: 0.78 },
    visible: { opacity: 1, y: 0, scale: 1 },
  },
};

export function TextEffect({
  children,
  per = "char",
  preset = "blur",
  className,
  delay = 0,
}: {
  children: string;
  per?: "char" | "word";
  preset?: TextPreset;
  className?: string;
  delay?: number;
}) {
  const { level } = useMotionLevel();

  if (level === "lite") {
    return <span className={className}>{children}</span>;
  }

  const segments =
    per === "word"
      ? children.split(/(\s+)/)
      : Array.from(children);

  const variant = presets[preset];
  const stagger = per === "word" ? 0.055 : 0.032;

  return (
    <motion.span
      aria-label={children}
      initial="hidden"
      animate="visible"
      transition={{ staggerChildren: stagger, delayChildren: delay }}
      className={cn("inline-flex flex-wrap items-baseline", className)}
    >
      {segments.map((segment, index) => (
        <motion.span
          key={`${segment}-${index}`}
          aria-hidden="true"
          variants={variant}
          transition={{
            type: "spring",
            stiffness: preset === "bounce" ? 420 : 300,
            damping: preset === "bounce" ? 18 : 24,
          }}
          className="inline-block whitespace-pre"
        >
          {segment}
        </motion.span>
      ))}
    </motion.span>
  );
}
