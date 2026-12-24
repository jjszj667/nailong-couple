"use client";

import { useEffect, useRef, useState } from "react";

type AMapInstance = {
  destroy: () => void;
  add: (overlay: unknown) => void;
};

type AMapGlobal = {
  Map: new (
    container: HTMLElement,
    opts: { zoom: number; center: [number, number]; viewMode?: string },
  ) => AMapInstance;
  Marker: new (opts: { position: [number, number]; title?: string }) => unknown;
};

declare global {
  interface Window {
    _AMapSecurityConfig?: { serviceHost: string } | { securityJsCode: string };
    AMap?: AMapGlobal;
  }
}

let amapLoaderPromise: Promise<AMapGlobal> | null = null;

function loadAmapScript(key: string, securityCode?: string): Promise<AMapGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("AMap requires browser environment"));
  }
  if (window.AMap) {
    return Promise.resolve(window.AMap);
  }
  if (!amapLoaderPromise) {
    amapLoaderPromise = new Promise<AMapGlobal>((resolve, reject) => {
      window._AMapSecurityConfig = securityCode
        ? { securityJsCode: securityCode }
        : { serviceHost: window.location.origin + "/api/amap" };
      const script = document.createElement("script");
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(key)}`;
      script.async = true;
      const fail = () => {
        window.clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        amapLoaderPromise = null;
        reject(new Error("AMap unavailable"));
      };
      const timer = window.setTimeout(fail, 10000);
      script.onload = () => {
        window.clearTimeout(timer);
        if (window.AMap) resolve(window.AMap);
        else fail();
      };
      script.onerror = fail;
      document.head.appendChild(script);
    });
  }
  return amapLoaderPromise;
}

export function ReportMapInner({
  latitude,
  longitude,
  label,
}: {
  latitude: number;
  longitude: number;
  label?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_AMAP_KEY?.trim();
    const securityCode = process.env.AMAP_LEGACY_CLIENT_CODE;
    if (!key) return;

    let cancelled = false;
    let map: AMapInstance | null = null;

    loadAmapScript(key, securityCode)
      .then((AMap) => {
        if (cancelled || !containerRef.current) return;
        const center: [number, number] = [longitude, latitude];
        map = new AMap.Map(containerRef.current, {
          zoom: 16,
          center,
          viewMode: "2D",
        });
        const marker = new AMap.Marker({
          position: center,
          title: label || "报备位置",
        });
        map.add(marker);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      if (map) {
        try {
          map.destroy();
        } catch {
          // 忽略销毁异常
        }
      }
    };
  }, [latitude, longitude, label]);

  return (
    <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-amber-200/70 bg-amber-50/50">
      <div data-glass-skip="" ref={containerRef} className="size-full" />
      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-amber-50/70 text-xs font-medium text-muted backdrop-blur-xs">
          正在加载高德地图…
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center bg-amber-50/90 px-4 text-center text-xs text-muted">
          小地图加载失败，可点击下方按钮在地图 App 中查看
        </div>
      )}
    </div>
  );
}
