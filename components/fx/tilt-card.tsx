"use client";

import { type HTMLAttributes, useRef } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { useMotionLevel } from "@/components/fx/motion-preference";
import { Spotlight } from "@/components/fx/spotlight";
import { cn } from "@/lib/utils";

/**
 * 3D 鼠标倾斜 + 聚光灯交互卡片容器（触屏端提供轻压反馈，精简模式自动退化）。
 */
export function TiltCard({
  children,
  className,
  maxTilt = 6.5,
  spotlight = true,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  maxTilt?: number;
  spotlight?: boolean;
}) {
  const { level } = useMotionLevel();
  const ref = useRef<HTMLDivElement | null>(null);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const mouseX = useMotionValue(-999);
  const mouseY = useMotionValue(-999);

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 24 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 24 });

  if (level === "lite") {
    return (
      <div className={className} {...rest}>
        {children}
      </div>
    );
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    mouseX.set(x);
    mouseY.set(y);
    const px = x / rect.width - 0.5;
    const py = y / rect.height - 0.5;
    rawRotateY.set(px * maxTilt * 2);
    rawRotateX.set(-py * maxTilt * 2);
  }

  function handlePointerLeave() {
    rawRotateX.set(0);
    rawRotateY.set(0);
  }

  return (
    <div style={{ perspective: 900 }} className="contents">
      <motion.div
        ref={ref}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        whileTap={{ scale: 0.985, rotateX: 1.5 }}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className={cn("group/tilt relative will-change-transform", className)}
        {...(rest as Record<string, unknown>)}
      >
        {spotlight && <Spotlight mouseX={mouseX} mouseY={mouseY} />}
        {children}
      </motion.div>
    </div>
  );
}
