"use client";

import { SlidingNumber } from "@/components/fx/sliding-number";

export function AnimatedNumber({ value, className = "" }: { value: number; className?: string }) {
  return <SlidingNumber value={value} className={`animated-number ${className}`} />;
}
