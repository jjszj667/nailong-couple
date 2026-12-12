"use client";

import { useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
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
  if (!settings) return (
    <button type="button" className="pose-toggle" role="switch" aria-label="自动轮播动作"
      aria-checked={enabled} title={enabled ? "暂停轮播" : "自动轮播"} onClick={() => setPlayback(!enabled)}>
      {enabled ? <Pause /> : <Play />}
    </button>
  );
  return <div className="jj-playback">
    <Switch checked={enabled} onChange={setPlayback} label="自动轮播动作" color="#ce851a" size="md"
      description="用于本机的首页和登录页，跟随系统的减少动态效果设置。" />
  </div>;
}
