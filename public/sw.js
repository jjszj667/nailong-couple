// Minimal push-only Service Worker. Never intercepts fetch or caches private HTML/API/signed photos.
const GUARD_DB = "jj-push-guard";
const GUARD_STORE = "state";
const GUARD_KEY = "activeUserId";

function openGuardDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(GUARD_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(GUARD_STORE)) {
        req.result.createObjectStore(GUARD_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function writeActiveUserId(userId) {
  try {
    const db = await openGuardDb();
    await new Promise((resolve) => {
      const tx = db.transaction(GUARD_STORE, "readwrite");
      const store = tx.objectStore(GUARD_STORE);
      if (typeof userId === "string" && userId) store.put(userId, GUARD_KEY);
      else store.delete(GUARD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    /* Ignore IDB errors in restricted contexts */
  }
}

function resolveSameOriginUrl(raw) {
  const fallback = self.location.origin + "/";
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallback;
  }
  try {
    const parsed = new URL(raw, self.location.origin);
    if (parsed.origin !== self.location.origin) return fallback;
    return parsed.href;
  } catch {
    return fallback;
  }
}

// Fail-closed live session check:
// - "matched": HTTP 200 and live session userId strictly equals non-empty recipientId -> safe to show private body.
// - "mismatch": HTTP 200 and logged out (null) or different account -> mask content AND unsubscribe stale push endpoint.
// - "unverified": missing recipientId, timeout, offline, or non-200 -> mask content (never fall back to cached IDB!).
async function checkLiveSessionRecipient(recipientId) {
  if (typeof recipientId !== "string" || !recipientId) {
    return "unverified";
  }
  let timer = null;
  try {
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), 2000);
    const resp = await fetch(self.location.origin + "/api/push/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    });
    if (resp.status !== 200) {
      return "unverified";
    }
    const data = await resp.json();
    if (!data || typeof data !== "object" || !Object.prototype.hasOwnProperty.call(data, "userId")) {
      return "unverified";
    }
    if (data.userId !== null && (typeof data.userId !== "string" || !data.userId)) {
      return "unverified";
    }
    const liveUserId = data.userId;
    await writeActiveUserId(liveUserId);
    return liveUserId === recipientId ? "matched" : "mismatch";
  } catch {
    return "unverified";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "SET_ACTIVE_USER") {
    event.waitUntil(writeActiveUserId(typeof msg.userId === "string" ? msg.userId : null));
  } else if (msg.type === "CLEAR_ACTIVE_USER") {
    event.waitUntil(writeActiveUserId(null));
  }
});

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let privateTitle = "JJ的快乐小屋";
      let privateBody = "TA 刚刚在小屋留下了新动态～";
      let safePath = "/";
      let tag = "house-update";
      let recipientId = null;

      if (event.data) {
        try {
          const parsed = event.data.json();
          const safeHref = resolveSameOriginUrl(parsed.url);
          const parsedUrl = new URL(safeHref);
          privateTitle = typeof parsed.title === "string" && parsed.title ? parsed.title : privateTitle;
          privateBody = typeof parsed.body === "string" && parsed.body ? parsed.body : privateBody;
          safePath = parsedUrl.pathname + parsedUrl.search + parsedUrl.hash;
          tag = typeof parsed.tag === "string" && parsed.tag ? parsed.tag : tag;
          recipientId = typeof parsed.recipientId === "string" && parsed.recipientId ? parsed.recipientId : null;
        } catch {
          /* Malformed non-JSON payloads lack recipientId and remain masked below. */
        }
      }

      const verdict = await checkLiveSessionRecipient(recipientId);

      if (verdict === "matched") {
        await self.registration.showNotification(privateTitle, {
          body: privateBody,
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          tag,
          data: { url: safePath },
        });
        return;
      }

      if (verdict === "mismatch") {
        await writeActiveUserId(null);
        try {
          const sub = await self.registration.pushManager.getSubscription();
          if (sub) await sub.unsubscribe();
        } catch {
          /* Ignore unsubscribe error */
        }
        await self.registration.showNotification("JJ的快乐小屋", {
          body: "登录状态已变更，已自动关闭本设备旧通知。",
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          tag: "house-session-changed",
          data: { url: "/login" },
        });
        return;
      }

      // verdict === "unverified": fail closed — never display private title or body!
      await self.registration.showNotification("JJ的快乐小屋", {
        body: "小屋有一条新消息，点开查看～",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag,
        data: { url: safePath },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const safeHref = resolveSameOriginUrl(event.notification.data?.url);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        try {
          if (new URL(client.url).origin === self.location.origin && "focus" in client) {
            client.navigate(safeHref);
            return client.focus();
          }
        } catch {
          /* Ignore non-standard client URLs */
        }
      }
      return self.clients.openWindow(safeHref);
    }),
  );
});
