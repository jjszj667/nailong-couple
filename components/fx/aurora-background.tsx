"use client";

import dynamic from "next/dynamic";
import { useMotionLevel } from "@/components/fx/motion-preference";

const DynamicAuroraCanvas = dynamic(
  () =>
    import("@/components/fx/aurora-background-canvas").then(
      (mod) => mod.AuroraBackgroundCanvas,
    ),
  { ssr: false },
);

export function AuroraBackground() {
  const { level } = useMotionLevel();

  if (level === "lite") {
    return (
      <div
        data-glass-skip=""
        data-aurora-mode="lite"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_10%,rgba(255,218,102,0.2),transparent_55%),radial-gradient(ellipse_at_85%_15%,rgba(255,155,179,0.16),transparent_50%)]"
      />
    );
  }

  return <DynamicAuroraCanvas />;
}
