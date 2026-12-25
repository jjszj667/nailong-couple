"use client";

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { MotionConfig } from "motion/react";
import { Switch } from "@/components/liquid-glass/controls/Switch";

export type MotionLevel = "full" | "lite";

const STORAGE_KEY = "niwa-motion";
const CHANGE_EVENT = "niwa-motion-change";

let cachedOverride: MotionLevel | null | undefined;

function readStoredOverride(): MotionLevel | null {
  if (typeof window === "undefined") return null;
  if (cachedOverride !== undefined) return cachedOverride;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cachedOverride = raw === "full" || raw === "lite" ? raw : null;
    return cachedOverride;
  } catch {
    return null;
  }
}

function systemRequestsLite() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getClientMotionLevel(): MotionLevel {
  return systemRequestsLite() ? "lite" : readStoredOverride() ?? "full";
}

function getServerMotionLevel(): MotionLevel {
  return "full";
}

function subscribeMotion(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedOverride = undefined;
      onStoreChange();
    }
  };
  const onCustom = () => onStoreChange();
  const onMedia = () => onStoreChange();

  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onCustom);
  media.addEventListener("change", onMedia);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onCustom);
    media.removeEventListener("change", onMedia);
  };
}

export function setMotionLevel(next: MotionLevel) {
  cachedOverride = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // 忽略隐私模式存储限制
  }
  if (typeof document !== "undefined") {
    document.documentElement.dataset.motion = getClientMotionLevel();
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

type MotionContextValue = {
  level: MotionLevel;
  setLevel: (next: MotionLevel) => void;
};

const MotionPreferenceContext = createContext<MotionContextValue>({
  level: "full",
  setLevel: setMotionLevel,
});

export function MotionPreferenceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const level = useSyncExternalStore(
    subscribeMotion,
    getClientMotionLevel,
    getServerMotionLevel,
  );

  useEffect(() => {
    if (document.documentElement.dataset.motion === level) return;
    document.documentElement.dataset.motion = level;
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [level]);

  return (
    <MotionPreferenceContext.Provider value={{ level, setLevel: setMotionLevel }}>
      <MotionConfig reducedMotion={level === "lite" ? "always" : "never"}>
        {children}
      </MotionConfig>
    </MotionPreferenceContext.Provider>
  );
}

export function useMotionLevel() {
  return useContext(MotionPreferenceContext);
}

export function MotionLevelSwitch() {
  const { level, setLevel } = useMotionLevel();
  const systemLite = useSyncExternalStore(subscribeMotion, systemRequestsLite, () => false);
  const isFull = level === "full";
  return (
    <div className="mb-4 border-b border-line pb-4">
      <Switch
        disabled={systemLite}
        checked={isFull}
        onChange={(checked) => setLevel(checked ? "full" : "lite")}
        label={isFull ? "动画效果：满格" : "动画效果：精简"}
        color="#e59a1a"
        size="md"
        description={
          systemLite ? "系统已开启减少动态效果。关闭系统设置后可调节站内动效。" : isFull
            ? "星夜场景开启极光背景、点击星火、3D 卡片与流光特效。"
            : "精简模式已关闭 WebGL 背景与重粒子特效，更省电流畅。"
        }
      />
    </div>
  );
}
