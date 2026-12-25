"use client";

import { useEffect, useRef } from "react";
import { formatDate } from "@/lib/utils";

export function WishStamp({ id, completedAt, fresh }: { id: string; completedAt: string | null; fresh: boolean }) {
  const stamp = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!fresh || !stamp.current || document.documentElement.dataset.motion === "lite" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = stamp.current;
    let animation: Animation | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const key = `niwa:wish-stamp:${id}:${completedAt}`;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch { /* The stamp remains readable without storage. */ }
      if (document.documentElement.dataset.motion === "lite" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      animation = node.animate([
        { transform: "rotate(-15deg) scale(1.45)", opacity: .1 },
        { transform: "rotate(-8deg) scale(.93)", opacity: 1, offset: .68 },
        { transform: "rotate(-8deg) scale(1)" },
      ], { duration: 370, easing: "ease-out" });
    });
    observer.observe(node);
    return () => { observer.disconnect(); animation?.cancel(); };
  }, [id, completedAt, fresh]);
  return <span ref={stamp} className="wish-stamp"><strong>我们做到了</strong>{completedAt && <small>{formatDate(completedAt)}</small>}</span>;
}
