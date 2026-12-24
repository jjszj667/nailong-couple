"use client";

import { useState } from "react";
import { DynamicIsland } from "@/components/fx/dynamic-island";

export function FlashIsland({
  message,
  tone,
}: {
  message: string;
  tone: "success" | "error";
}) {
  const [open, setOpen] = useState(true);
  return (
    <DynamicIsland
      open={open}
      tone={tone}
      title={message}
      durationMs={tone === "error" ? 6500 : 4500}
      onClose={() => setOpen(false)}
    />
  );
}
