"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname } from "next/navigation";
import { Heart } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass/glass-button";

export async function celebrate(origin: HTMLElement, reveal: () => void) {
  let done = false;
  const change = () => {
    if (done) return;
    done = true;
    flushSync(reveal);
  };
  if (document.documentElement.dataset.motion === "lite" || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  try {
    const { sweepPage, sweepFrom } = await import("@/components/liquid-glass/glass-sweep");
    if (!origin.isConnected) return;
    const started = sweepPage({
      ...sweepFrom(origin, "center"), work: Promise.resolve(), change,
      colors: ["#b74d61", "#f99985", "#ffcf66", "#fff3cf"],
    });
    if (!started) change();
  } catch {
    change();
  }
}

export function AnniversaryWish() {
  const [opened, setOpened] = useState(false);
  const busy = useRef(false);
  return <div className="mt-4" aria-live="polite">
    {opened ? <p className="text-sm font-bold text-rose-800">下一个今天，也要一起过。♡</p> :
      <GlassButton size="md" icon={<Heart />} onClick={event => {
        if (busy.current) return;
        busy.current = true;
        void celebrate(event.currentTarget, () => setOpened(true));
      }}>拆开今天的祝福</GlassButton>}
  </div>;
}

// The server owns authentication. Only a completed login → home navigation plays the entrance.
export function ArrivalWave() {
  const path = usePathname();
  const previous = useRef(path);
  useEffect(() => {
    const login = previous.current === "/login";
    previous.current = path;
    if (!login || path !== "/" || document.documentElement.dataset.motion === "lite" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const wave = document.createElement("div");
    wave.className = "jj-arrival-wave";
    wave.ariaHidden = "true";
    document.body.append(wave);
    const timer = setTimeout(() => wave.remove(), 1200);
    return () => { clearTimeout(timer); wave.remove(); };
  }, [path]);
  return null;
}
