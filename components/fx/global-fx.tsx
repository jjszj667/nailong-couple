"use client";

import { useEffect } from "react";
import { AuroraBackground } from "@/components/fx/aurora-background";
import { ClickSpark } from "@/components/fx/click-spark";
import { installGlobalRipple } from "@/components/fx/ripple";

export function GlobalFx() {
  useEffect(() => {
    return installGlobalRipple();
  }, []);

  return (
    <>
      <AuroraBackground />
      <ClickSpark />
    </>
  );
}
