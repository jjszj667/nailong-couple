"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { AuroraBackground } from "@/components/fx/aurora-background";
import { useStarrySky } from "@/components/glass/sky";
import { useMotionLevel } from "@/components/fx/motion-preference";
import { sceneForPath } from "@/lib/motion";

export function MotionEnvironment() {
  const node = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { level } = useMotionLevel();
  const night = useStarrySky();
  useEffect(() => {
    const el = node.current;
    if (!el) return;
    const reduced = level === "lite";
    const fine = matchMedia("(pointer: fine)");
    let frame = 0;
    const sheet = document.querySelector<HTMLElement>(".entry-glass");
    const visibility = () => { el.dataset.paused = String(document.hidden || reduced); };
    const pointer = (event: PointerEvent) => {
      if (reduced || !fine.matches || document.hidden || frame) return;
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--pointer-x", `${(event.clientX / innerWidth - .5) * 24}px`);
        el.style.setProperty("--pointer-y", `${(event.clientY / innerHeight - .5) * 20}px`);
        if (sheet) {
          const box = sheet.getBoundingClientRect();
          sheet.style.setProperty("--light-x", `${event.clientX - box.left}px`);
          sheet.style.setProperty("--light-y", `${event.clientY - box.top}px`);
        }
        frame = 0;
      });
    };
    const mood = (event: Event) => {
      const color = (event as CustomEvent<string>).detail;
      if (/^#[\da-f]{6}$/i.test(color)) { el.style.setProperty("--environment-mood", color); el.style.setProperty("--environment-a", color); }
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pointermove", pointer, { passive: true });
    window.addEventListener("niwa:mood", mood);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("niwa:mood", mood);
    };
  }, [pathname, level]);
  useEffect(() => { node.current?.style.removeProperty("--environment-mood"); node.current?.style.removeProperty("--environment-a"); }, [pathname]);
  return (
    <div ref={node} className="motion-environment" data-scene={sceneForPath(pathname)} data-night={night} aria-hidden="true">
      <span className="night-sky" />
      {night && level === "full" && <AuroraBackground />}
      <span className="ambient-orb orb-one" /><span className="ambient-orb orb-two" />
      <span className="sky-bubble" /><span className="sky-bubble" /><span className="sky-bubble" />
      <svg width="0" height="0" focusable="false">
        <defs>
          <filter id="water-lens" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".014 .023" numOctaves="2" seed="7" result="waves" />
            <feDisplacementMap in="SourceGraphic" in2="waves" scale="21" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
    </div>
  );
}
