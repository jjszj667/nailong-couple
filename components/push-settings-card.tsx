"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Bell, BellRing, LogOut, Smartphone } from "lucide-react";
import {
  logoutAction,
  removePushSubscriptionAction,
  saveBarkChannelAction,
  savePushSubscriptionAction,
  syncDevicePushOwnerAction,
} from "@/app/actions";
import { SubmitButton } from "@/components/ui/submit-button";

const GUARD_DB = "jj-push-guard";
const GUARD_STORE = "state";
const GUARD_KEY = "activeUserId";

async function syncPushGuardUser(userId: string | null): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if ("indexedDB" in window) {
      await new Promise<void>((resolve) => {
        const req = indexedDB.open(GUARD_DB, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(GUARD_STORE)) {
            req.result.createObjectStore(GUARD_STORE);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(GUARD_STORE, "readwrite");
          const store = tx.objectStore(GUARD_STORE);
          if (userId) store.put(userId, GUARD_KEY);
          else store.delete(GUARD_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        };
        req.onerror = () => resolve();
      });
    }
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      reg?.active?.postMessage(
        userId ? { type: "SET_ACTIVE_USER", userId } : { type: "CLEAR_ACTIVE_USER" },
      );
    }
  } catch {
    /* Ignore restricted browser storage environments. */
  }
}

export function PushDeviceGuard({ userId }: { userId: string | null }) {
  useEffect(() => {
    let active = true;
    void (async () => {
      await syncPushGuardUser(userId);
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        if (!sub || !active) return;
        if (!userId) {
          await sub.unsubscribe().catch(() => null);
          return;
        }
        const { status } = await syncDevicePushOwnerAction(sub.endpoint);
        if (!active) return;
        if (status !== "owned") {
          await sub.unsubscribe().catch(() => null);
        }
      } catch {
        /* Guard checks never disrupt page rendering. */
      }
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  return null;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input.trim());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function LogoutWithPushCleanup() {
  const [loggingOut, startLogout] = useTransition();

  function handleLogout() {
    startLogout(async () => {
      try {
        await syncPushGuardUser(null);
        if (typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window) {
          const reg = await navigator.serviceWorker.getRegistration("/sw.js");
          const sub = await reg?.pushManager.getSubscription();
          if (sub) {
            const endpoint = sub.endpoint;
            await sub.unsubscribe().catch(() => null);
            await removePushSubscriptionAction(endpoint).catch(() => null);
          }
        }
      } catch {
        /* Never block logout on browser PushManager errors. */
      }
      await logoutAction();
    });
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <button
        type="button"
        disabled={loggingOut}
        onClick={handleLogout}
        className="pill-button w-full bg-stone-100 text-stone-700 shadow-none"
      >
        <LogOut className="size-4" />
        {loggingOut ? "正在退出…" : "退出登录"}
      </button>
    </div>
  );
}

const noopSubscribe = () => () => {};

export function PushSettingsCard({
  vapidPublicKey,
  pushConfigured,
  barkHint,
  ownEndpointHashes,
}: {
  vapidPublicKey: string | null;
  pushConfigured: boolean;
  barkHint: string | null;
  ownEndpointHashes: string[];
}) {
  const supported = useSyncExternalStore(
    noopSubscribe,
    () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window,
    () => false,
  );
  const [subscribed, setSubscribed] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!supported) return;
    let active = true;
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (!active) return;
        if (!sub) {
          setSubscribed(false);
          return;
        }
        const localHash = await sha256Hex(sub.endpoint);
        if (active) setSubscribed(ownEndpointHashes.includes(localHash));
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [supported, ownEndpointHashes]);

  function toggleWebPush() {
    if (!supported || !vapidPublicKey) return;
    setStatusText("");
    startTransition(async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const existing = await reg.pushManager.getSubscription();
        if (existing && subscribed) {
          const removed = await removePushSubscriptionAction(existing.endpoint);
          if (!removed.ok) {
            setStatusText(removed.message || "关闭推送失败，请稍后重试。");
            return;
          }
          await existing.unsubscribe();
          setSubscribed(false);
          setStatusText("已关闭本设备的浏览器通知。");
          return;
        }
        if (existing && !subscribed) {
          await existing.unsubscribe().catch(() => null);
        }
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setStatusText("请在浏览器或系统设置中允许通知权限。");
          return;
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
        const json = sub.toJSON();
        const p256dh = json.keys?.p256dh ?? "";
        const auth = json.keys?.auth ?? "";
        const saved = await savePushSubscriptionAction({
          endpoint: sub.endpoint,
          p256dh,
          auth,
          userAgent: navigator.userAgent.slice(0, 280),
        });
        if (!saved.ok) {
          await sub.unsubscribe();
          setStatusText(saved.message);
          return;
        }
        setSubscribed(true);
        setStatusText(saved.message);
      } catch {
        setStatusText("暂时无法开启浏览器推送，也可使用下方 Bark 推送。");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50/80 p-3 text-xs leading-5 text-brown">
        <Smartphone className="mt-0.5 size-4 shrink-0 text-nailong-deep" />
        <p>
          <strong>添加到手机主屏幕：</strong>iPhone 用 Safari 点底部「分享 → 添加到主屏幕」，安卓点浏览器菜单「安装应用」，即可像独立 App 一样全屏打开小屋。
        </p>
      </div>

      {vapidPublicKey && supported && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/80 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-brown">本设备系统推送通知</p>
            <p className="mt-0.5 text-xs text-muted">
              {subscribed ? "已绑定当前账号 · 关掉网页也能收到 TA 的报备与回信" : "开启后，TA 发报备或留言会直接弹系统通知"}
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={toggleWebPush}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              subscribed ? "bg-stone-100 text-brown" : "bg-nailong text-brown shadow-xs"
            }`}
          >
            {subscribed ? <Bell className="size-3.5" /> : <BellRing className="size-3.5" />}
            {pending ? "处理中…" : subscribed ? "关闭推送" : "开启推送"}
          </button>
        </div>
      )}

      {statusText && <p className="text-xs font-semibold text-nailong-deep">{statusText}</p>}

      {pushConfigured ? (
        <form action={saveBarkChannelAction} className="space-y-2.5 border-t border-line pt-3">
          {barkHint && (
            <p className="rounded-xl bg-green-50/80 px-3 py-1.5 text-xs font-semibold text-green-800">
              当前已加密绑定：{barkHint}（留空保存即可关闭）
            </p>
          )}
          <label className="block text-xs font-bold text-brown">
            离线推送链接（Bark 官方通道 · 留空关闭）
            <input
              name="bark_url"
              type="url"
              placeholder="https://api.day.app/你的Bark设备码"
              className="field mt-1.5 text-xs"
            />
          </label>
          <SubmitButton className="w-full" pendingText="正在保存…">
            {barkHint ? "更新或关闭离线推送" : "保存离线推送设置"}
          </SubmitButton>
        </form>
      ) : (
        <p className="border-t border-line pt-3 text-xs text-muted">
          管理员在部署环境配置 <code>PUSH_SEAL_SECRET</code> 或 <code>VAPID_PRIVATE_KEY</code> 后即可启用离线推送提醒。
        </p>
      )}
    </div>
  );
}
