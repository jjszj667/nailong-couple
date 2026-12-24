"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useMotionLevel } from "@/components/fx/motion-preference";

/**
 * 视口交错弹入容器与单项（spring + blur）。
 */
export function InViewStagger({
  children,
  className,
  stagger = 0.055,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
}) {
  const { level } = useMotionLevel();
  if (level === "lite") {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-24px" }}
      transition={{ staggerChildren: stagger }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function InViewItem({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const { level } = useMotionLevel();
  if (level === "lite") {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20, scale: 0.97, filter: "blur(5px)" },
        visible: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
      }}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-20px" }}
      transition={{
        type: "spring",
        stiffness: 280,
        damping: 24,
        delay,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
