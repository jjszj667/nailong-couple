"use client";

import { useSyncExternalStore } from "react";
import { Clock3, MoonStar, Sun } from "lucide-react";

const key = "jj-starry-sky";
export type SkyMode = "auto" | "day" | "night";
let preference: SkyMode | undefined;

function autoIsNight() {
  try {
    const hourText = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Shanghai",
      hour: "numeric",
      hour12: false,
    }).format(new Date());
    const hour = Number(hourText) % 24;
    return hour >= 19 || hour < 6;
  } catch {
    const hour = new Date().getHours();
    return hour >= 19 || hour < 6;
  }
}

function readMode(): SkyMode {
  if (preference) return preference;
  try {
    const saved = localStorage.getItem(key);
    if (saved === "day" || saved === "night" || saved === "auto") return saved;
  } catch {
    /* Private browsing keeps default auto mode. */
  }
  return "auto";
}

function readNight() {
  const mode = readMode();
  if (mode === "night") return true;
  if (mode === "day") return false;
  return autoIsNight();
}

function subscribe(notify: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === key || !event.key) {
      preference = undefined;
      notify();
    }
  }
  function onVisible() {
    if (!document.hidden) notify();
  }
  const timer = window.setInterval(notify, 60_000);
  window.addEventListener(key, notify);
  window.addEventListener("storage", sync);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener(key, notify);
    window.removeEventListener("storage", sync);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

export function setSkyMode(next: SkyMode) {
  preference = next;
  try {
    if (next === "auto") localStorage.removeItem(key);
    else localStorage.setItem(key, next);
  } catch {
    /* Still works in memory. */
  }
  window.dispatchEvent(new Event(key));
}

export function useSkyMode(): SkyMode {
  return useSyncExternalStore(subscribe, readMode, () => "auto");
}

export function useStarrySky() {
  return useSyncExternalStore(subscribe, readNight, () => false);
}

export function SkySwitch() {
  const night = useStarrySky();
  return (
    <button
      type="button"
      className="sky-switch"
      role="switch"
      aria-label="星夜场景"
      title={night ? "切换到晴空" : "切换到星夜"}
      aria-checked={night}
      onClick={() => setSkyMode(night ? "day" : "night")}
    >
      <Sun />
      <MoonStar />
    </button>
  );
}

export function SkyModeSelector() {
  const mode = useSkyMode();
  const options: Array<{ value: SkyMode; label: string; Icon: typeof Sun }> = [
    { value: "auto", label: "随时间自动", Icon: Clock3 },
    { value: "day", label: "晴空", Icon: Sun },
    { value: "night", label: "星夜", Icon: MoonStar },
  ];
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-brown">天空场景</span>
        <span className="text-xs text-muted">自动模式晚 19:00–早 6:00 开启星夜</span>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="天空场景模式">
        {options.map(({ value, label, Icon }) => {
          const active = mode === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSkyMode(value)}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                active
                  ? "border-amber-400 bg-nailong text-brown shadow-xs"
                  : "border-line bg-white/80 text-muted hover:text-brown"
              }`}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
