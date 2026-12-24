"use client";
import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { useMotionLevel } from "@/components/fx/motion-preference";

export function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { level } = useMotionLevel();
  return (
    <ViewTransition
      key={pathname}
      enter={{ "nav-forward": "niwa-forward", "nav-back": "niwa-back", default: "niwa-enter" }}
      exit={{ "nav-forward": "niwa-forward", "nav-back": "niwa-back", default: "niwa-exit" }}
      default="none"
    >
      {level === "lite" ? (
        <div className="route-content">{children}</div>
      ) : (
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 14, scale: 0.985, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          transition={{ type: "spring", stiffness: 300, damping: 26, mass: 0.75 }}
          className="route-content"
        >
          {children}
        </motion.div>
      )}
    </ViewTransition>
  );
}
export function SharedVisual({ name, children }: { name: string; children: ReactNode }) {
  return <ViewTransition name={name} share="niwa-morph" default="none"><div className="shared-visual">{children}</div></ViewTransition>;
}
