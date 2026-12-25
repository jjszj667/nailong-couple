import test from "node:test";
import assert from "node:assert/strict";
import { createECDH } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { buildMealPool, DEFAULT_MEAL_PRESETS, pickRandomMeal } from "../lib/meal-roulette.ts";
import { buildCoupleCalendarIcs, fetchAllExportRows, formatIcsUtcStamp, summarizeCouplePeriods } from "../lib/couple-recap.ts";
import {
  derivePushClaimToken,
  derivePushPruneToken,
  encryptWebPushPayload,
  hashPushEndpoint,
  isAllowedWebPushEndpoint,
  isBarkResponseOk,
  maskBarkUrl,
  normalizeBarkUrl,
  sealPushValue,
  unsealPushValue,
} from "../lib/push-notify.ts";

test("meal roulette deduplicates custom dishes, saved places and presets in priority order", () => {
  const pool = buildMealPool(["巷口小火锅", "深夜寿司", "巷口小火锅"], ["  巷口小火锅 ", "自制番茄牛腩"]);
  assert.equal(pool[0].label, "巷口小火锅");
  assert.equal(pool[0].source, "custom");
  assert.equal(pool[1].label, "自制番茄牛腩");
  assert.equal(pool[1].source, "custom");
  assert.equal(pool[2].label, "深夜寿司");
  assert.equal(pool[2].source, "place");
  assert.equal(pool.length, 3 + DEFAULT_MEAL_PRESETS.length);

  const first = pickRandomMeal(pool, null, () => 0);
  assert.equal(first?.label, "巷口小火锅");
  const next = pickRandomMeal(pool, "巷口小火锅", () => 0);
  assert.equal(next?.label, "自制番茄牛腩");
});

test("couple recap aggregates monthly/yearly counts and builds valid RFC 5545 ICS", () => {
  const summary = summarizeCouplePeriods({
    monthPrefix: "2026-12",
    yearPrefix: "2026",
    checkinDates: ["2026-12-01", "2026-12-25", "2026-08-10"],
    reportDates: ["2026-12-24"],
    moods: [
      { mood_date: "2026-12-01", value: "pleasant" },
      { mood_date: "2026-12-02", value: "very_pleasant" },
      { mood_date: "2026-12-03", value: "very_pleasant" },
      { mood_date: "2026-05-01", value: "pleasant" },
      { mood_date: "2026-05-02", value: "pleasant" },
    ],
    placeDates: ["2026-12-10", "2026-10-01"],
    completedWishDates: ["2026-12-20"],
  });
  assert.deepEqual(summary.month, { meals: 2, reports: 1, places: 1, wishes: 1, topMood: "超级开心" });
  assert.deepEqual(summary.year, { meals: 3, reports: 1, places: 2, wishes: 1, topMood: "开心" });

  const ics = buildCoupleCalendarIcs(
    [
      {
        id: "e1",
        title: "第一次旅行, 海边; 看日落",
        event_date: "2026-12-31",
        note: "记得带相机\n和围巾",
        repeat_type: "yearly",
      },
      {
        id: "e2",
        title: "跨年晚餐",
        event_date: "2027-01-01",
        note: null,
        repeat_type: "none",
      },
    ],
    { title: "我们", start_date: "2025-05-20" },
    "20261226T000000Z",
  );
  assert.match(ics, /BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20250520\r\nDTEND;VALUE=DATE:20250521\r\nRRULE:FREQ=YEARLY/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\nRRULE:FREQ=YEARLY/);
  assert.match(ics, /SUMMARY:第一次旅行\\, 海边\\; 看日落/);
  assert.match(ics, /DESCRIPTION:记得带相机\\n和围巾/);

  const liveStamp = formatIcsUtcStamp(new Date("2026-12-26T02:35:09.456Z"));
  assert.equal(liveStamp, "20261226T023509Z");
  const liveIcs = buildCoupleCalendarIcs([], { title: "我们", start_date: "2025-05-20" });
  assert.match(liveIcs, /DTSTAMP:\d{8}T\d{6}Z\r\n/);
});

test("export pagination fetches >1000 rows completely and fails closed on mid-stream DB errors", async () => {
  const dataset = Array.from({ length: 1205 }, (_, i) => ({ id: i + 1 }));
  const exported = await fetchAllExportRows(async (from, to) => ({
    data: dataset.slice(from, to + 1),
    error: null,
  }));
  assert.equal(exported.length, 1205);
  assert.equal(exported[0].id, 1);
  assert.equal(exported[1204].id, 1205);

  await assert.rejects(
    () =>
      fetchAllExportRows(async (from) =>
        from === 0
          ? { data: dataset.slice(0, 500), error: null }
          : { data: null, error: new Error("DB_READ_FAILED") },
      ),
    /DB_READ_FAILED/,
  );
});

test("push helpers enforce strict trusted-host allowlists, AES-256-GCM sealing and RFC 8291 framing", () => {
  assert.equal(isAllowedWebPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
  assert.equal(isAllowedWebPushEndpoint("https://web.push.apple.com/Qabc"), true);
  assert.equal(isAllowedWebPushEndpoint("http://fcm.googleapis.com/fcm/send/abc"), false);
  assert.equal(isAllowedWebPushEndpoint("https://fcm.googleapis.com:8443/fcm/send/abc"), false);
  assert.equal(isAllowedWebPushEndpoint("https://evil.example.com/fcm.googleapis.com"), false);
  assert.equal(isAllowedWebPushEndpoint("https://user:pass@fcm.googleapis.com/send"), false);

  assert.equal(normalizeBarkUrl("https://api.day.app/AbCdEfGhIjKlMnOpQrStUv/extra", []), "https://api.day.app/AbCdEfGhIjKlMnOpQrStUv");
  assert.equal(normalizeBarkUrl("https://rebind-attacker.example.com/AbCdEfGhIjKlMnOpQrStUv", []), null);
  assert.equal(normalizeBarkUrl("https://bark.my-trusted.example/AbCdEfGhIjKlMnOpQrStUv", ["bark.my-trusted.example"]), "https://bark.my-trusted.example/AbCdEfGhIjKlMnOpQrStUv");
  assert.equal(normalizeBarkUrl("http://api.day.app/AbCdEfGhIjKlMnOpQrStUv", []), null);
  assert.equal(normalizeBarkUrl("https://127.0.0.1/AbCdEfGhIjKlMnOpQrStUv", ["127.0.0.1"]), null);
  assert.equal(normalizeBarkUrl("https://localhost/AbCdEfGhIjKlMnOpQrStUv", ["localhost"]), null);
  assert.equal(normalizeBarkUrl("https://api.day.app:8443/AbCdEfGhIjKlMnOpQrStUv", []), null);
  assert.equal(maskBarkUrl("https://api.day.app/AbCdEfGhIjKlMnOpQrStUv"), "https://api.day.app/****StUv");

  const testSecret = "test-server-only-push-seal-secret-32bytes";
  const sealed = sealPushValue("https://api.day.app/AbCdEfGhIjKlMnOpQrStUv", "bark-url:user-b", testSecret);
  assert.ok(!sealed.includes("AbCdEfGhIjKlMnOpQrStUv"));
  assert.equal(unsealPushValue(sealed, "bark-url:user-b", testSecret), "https://api.day.app/AbCdEfGhIjKlMnOpQrStUv");
  assert.equal(unsealPushValue(sealed, "bark-url:user-a", testSecret), null);
  assert.equal(unsealPushValue(sealed, "bark-url:user-b", "wrong-secret-00000000000000"), null);

  const hash = hashPushEndpoint("https://fcm.googleapis.com/fcm/send/demo");
  const prune = derivePushPruneToken(hash, "user-b", testSecret);
  assert.equal(prune.tokenHash.length, 64);
  const claim = derivePushClaimToken("https://fcm.googleapis.com/fcm/send/demo", testSecret);
  assert.equal(claim.tokenHash.length, 64);
  assert.notEqual(claim.token, prune.token);

  assert.equal(isBarkResponseOk(true, { code: 200, message: "success" }), true);
  assert.equal(isBarkResponseOk(true, { message: "missing code" }), false);
  assert.equal(isBarkResponseOk(true, { code: "200" }), false);
  assert.equal(isBarkResponseOk(true, { code: 400 }), false);
  assert.equal(isBarkResponseOk(false, { code: 200 }), false);
  assert.equal(isBarkResponseOk(true, null), false);

  const subscriber = createECDH("prime256v1");
  subscriber.generateKeys();
  const p256dh = subscriber.getPublicKey().toString("base64url");
  const auth = Buffer.alloc(16, 7).toString("base64url");
  const payload = JSON.stringify({ title: "小屋提醒", body: "收到一条新报备" });
  const encrypted = encryptWebPushPayload(payload, p256dh, auth);
  assert.equal(encrypted.readUInt32BE(16), 4096);
  assert.equal(encrypted.readUInt8(20), 65);
  assert.ok(encrypted.length > 86 + Buffer.byteLength(payload));
});

test("service worker fails closed on 503/offline/missing recipientId and unsubscribes on session mismatch", async () => {
  const swSource = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

  async function simulatePush(payloadObj, fetchImpl) {
    const notifications = [];
    let unsubscribed = 0;
    const listeners = {};
    const selfMock = {
      location: { origin: "https://jjhome.online" },
      skipWaiting: () => {},
      clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} },
      registration: {
        showNotification: async (title, opts) => {
          notifications.push({ title, ...opts });
        },
        pushManager: {
          getSubscription: async () => ({
            unsubscribe: async () => {
              unsubscribed += 1;
              return true;
            },
          }),
        },
      },
      addEventListener: (type, fn) => {
        listeners[type] = fn;
      },
    };
    const context = vm.createContext({
      self: selfMock,
      URL,
      AbortController,
      setTimeout,
      clearTimeout,
      fetch: fetchImpl,
      indexedDB: {
        open: () => {
          throw new Error("IDB_DISABLED_IN_TEST");
        },
      },
    });
    vm.runInContext(swSource, context);

    let pendingPromise;
    listeners.push({
      data: {
        json: () => payloadObj,
        text: () => JSON.stringify(payloadObj),
      },
      waitUntil: (p) => {
        pendingPromise = p;
      },
    });
    await pendingPromise;
    return { notifications, unsubscribed };
  }

  const okRun = await simulatePush(
    { title: "私密标题", body: "私密心情正文", url: "/#mood", recipientId: "user-b" },
    async () => ({ status: 200, ok: true, json: async () => ({ userId: "user-b" }) }),
  );
  assert.equal(okRun.notifications[0].title, "私密标题");
  assert.equal(okRun.notifications[0].body, "私密心情正文");
  assert.equal(okRun.unsubscribed, 0);

  // HTTP 202 / 206 even with matching userId MUST NOT pass (strictly HTTP 200 only)
  const status202Run = await simulatePush(
    { title: "私密标题", body: "私密心情正文", url: "/#mood", recipientId: "user-b" },
    async () => ({ status: 202, ok: true, json: async () => ({ userId: "user-b" }) }),
  );
  assert.equal(status202Run.notifications[0].title, "JJ的快乐小屋");
  assert.ok(!status202Run.notifications[0].body.includes("私密"));
  assert.equal(status202Run.unsubscribed, 0);

  // HTTP 200 with malformed empty object {} -> unverified (masked, does NOT mistakenly unsubscribe)
  const malformed200Run = await simulatePush(
    { title: "私密标题", body: "私密心情正文", url: "/#mood", recipientId: "user-b" },
    async () => ({ status: 200, ok: true, json: async () => ({}) }),
  );
  assert.equal(malformed200Run.notifications[0].title, "JJ的快乐小屋");
  assert.ok(!malformed200Run.notifications[0].body.includes("私密"));
  assert.equal(malformed200Run.unsubscribed, 0);

  const err503Run = await simulatePush(
    { title: "私密标题", body: "私密心情正文", url: "/#mood", recipientId: "user-b" },
    async () => ({ status: 503, ok: false, json: async () => ({}) }),
  );
  assert.equal(err503Run.notifications[0].title, "JJ的快乐小屋");
  assert.ok(!err503Run.notifications[0].body.includes("私密"));
  assert.equal(err503Run.unsubscribed, 0);

  const missingRecipRun = await simulatePush(
    { title: "私密标题", body: "私密心情正文", url: "//evil.example.com/phish" },
    async () => ({ status: 200, ok: true, json: async () => ({ userId: "user-b" }) }),
  );
  assert.equal(missingRecipRun.notifications[0].title, "JJ的快乐小屋");
  assert.ok(!missingRecipRun.notifications[0].body.includes("私密"));
  assert.equal(missingRecipRun.notifications[0].data.url, "/");

  const switchedRun = await simulatePush(
    { title: "私密标题", body: "私密心情正文", url: "/report", recipientId: "user-b" },
    async () => ({ status: 200, ok: true, json: async () => ({ userId: "user-a" }) }),
  );
  assert.equal(switchedRun.notifications[0].title, "JJ的快乐小屋");
  assert.ok(!switchedRun.notifications[0].body.includes("私密"));
  assert.equal(switchedRun.unsubscribed, 1);

  const loggedOutRun = await simulatePush(
    { title: "私密标题", body: "私密心情正文", url: "/report", recipientId: "user-b" },
    async () => ({ status: 200, ok: true, json: async () => ({ userId: null }) }),
  );
  assert.equal(loggedOutRun.notifications[0].title, "JJ的快乐小屋");
  assert.ok(!loggedOutRun.notifications[0].body.includes("私密"));
  assert.equal(loggedOutRun.unsubscribed, 1);
});
