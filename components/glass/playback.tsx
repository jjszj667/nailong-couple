"use client";

import { useSyncExternalStore } from "react";
import { Switch } from "@/components/liquid-glass/controls/Switch";

const key = "jj-companion-autoplay";
let local: boolean | undefined;
function read() {
  try { return local ?? localStorage.getItem(key) !== "off"; }
  catch { return local ?? true; }
}
function subscribe(update: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key === key) { local = undefined; update(); }
  };
  window.addEventListener(key, update);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener(key, update);
    window.removeEventListener("storage", sync);
  };
}
export function usePlayback() {
  return useSyncExternalStore(subscribe, read, () => true);
}
function setPlayback(next: boolean) {
  local = next;
  try { localStorage.setItem(key, next ? "on" : "off"); } catch { /* Memory fallback. */ }
  window.dispatchEvent(new Event(key));
}
export function PlaybackSwitch({ settings = false }: { settings?: boolean }) {
  const enabled = usePlayback();
  return <div className="jj-playback">
    <Switch checked={enabled} onChange={setPlayback} label="自动轮播动作" color="#ce851a" size={settings ? "md" : "sm"}
      description={settings ? "控制这台设备上首页和登录页的奶龙动作，跟随系统的减少动态效果设置。" : undefined} />
  </div>;
}
