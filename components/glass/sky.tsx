"use client";

import { useSyncExternalStore } from "react";
import { MoonStar, Sun } from "lucide-react";

const key = "jj-starry-sky";
let preference: boolean | undefined;

function read() {
  try { return preference ?? (localStorage.getItem(key) === "night"); }
  catch { return preference ?? false; }
}
function subscribe(notify: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === key || !event.key) {
      preference = undefined;
      notify();
    }
  }
  window.addEventListener(key, notify);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener(key, notify);
    window.removeEventListener("storage", sync);
  };
}
export function useStarrySky() {
  return useSyncExternalStore(subscribe, read, () => false);
}
export function SkySwitch() {
  const night = useStarrySky();
  return (
    <button type="button" className="sky-switch" role="switch" aria-label="星夜场景"
      title={night ? "切换到晴空" : "切换到星夜"} aria-checked={night}
      onClick={() => {
        preference = !night;
        try { localStorage.setItem(key, night ? "day" : "night"); }
        catch { /* The selection still works in private browsing. */ }
        window.dispatchEvent(new Event(key));
      }}>
      <Sun /><MoonStar />
    </button>
  );
}
