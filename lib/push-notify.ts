import {
  createCipheriv,
  createDecipheriv,
  createECDH,
  createHash,
  createHmac,
  createPrivateKey,
  createSign,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { createClient } from "@/lib/supabase/server";
import type { sendWechatNotice, WechatMode } from "@/lib/wechat-push";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  recipientId?: string;
};

type PushTargetKeys = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

type SealedPushSubscriptionRow = {
  id: string;
  sealed_target: string;
};

const ALLOWED_PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  ".fcm.googleapis.com",
  ".push.apple.com",
  ".push.services.mozilla.com",
  ".updates.push.services.mozilla.com",
  ".notify.windows.com",
];

const DEFAULT_ALLOWED_BARK_HOSTS = ["api.day.app"];

function toBase64Url(buf: Buffer | Uint8Array): string {
  return Buffer.from(buf).toString("base64url");
}

function fromBase64Url(input: string): Buffer {
  return Buffer.from(input, "base64url");
}

export function getPushSealSecret(): string | null {
  const secret = process.env.PUSH_SEAL_SECRET?.trim() || process.env.VAPID_PRIVATE_KEY?.trim() || "";
  return secret.length >= 16 ? secret : null;
}

export function isPushChannelConfigured(secret = getPushSealSecret()): boolean {
  return Boolean(secret && secret.length >= 16);
}

export function hashPushEndpoint(endpoint: string): string {
  return createHash("sha256").update(endpoint.trim(), "utf8").digest("hex");
}

export function maskBarkUrl(normalizedUrl: string): string {
  const parsed = new URL(normalizedUrl);
  const key = parsed.pathname.replace(/^\//, "");
  return `${parsed.origin}/****${key.slice(-4)}`;
}

export function sealPushValue(plaintext: string, aad: string, secret = getPushSealSecret()): string {
  if (!secret || secret.length < 16) throw new Error("PUSH_SEAL_SECRET_MISSING");
  const key = Buffer.from(
    hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.from("jj-house-push-seal-v1", "utf8"), Buffer.from(aad, "utf8"), 32),
  );
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${toBase64Url(iv)}.${toBase64Url(encrypted)}.${toBase64Url(tag)}`;
}

export function unsealPushValue(sealed: string, aad: string, secret = getPushSealSecret()): string | null {
  if (!secret || secret.length < 16 || typeof sealed !== "string") return null;
  const parts = sealed.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const iv = fromBase64Url(parts[1]);
    const ciphertext = fromBase64Url(parts[2]);
    const tag = fromBase64Url(parts[3]);
    if (iv.length !== 12 || tag.length !== 16) return null;
    const key = Buffer.from(
      hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.from("jj-house-push-seal-v1", "utf8"), Buffer.from(aad, "utf8"), 32),
    );
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plain.toString("utf8");
  } catch {
    return null;
  }
}

export function derivePushPruneToken(
  endpointHash: string,
  ownerUserId: string,
  secret = getPushSealSecret(),
): { token: string; tokenHash: string } {
  if (!secret || secret.length < 16) throw new Error("PUSH_SEAL_SECRET_MISSING");
  const key = Buffer.from(
    hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.from("jj-house-push-prune-v1", "utf8"), Buffer.alloc(0), 32),
  );
  const token = createHmac("sha256", key).update(`${ownerUserId}:${endpointHash}`, "utf8").digest("base64url");
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  return { token, tokenHash };
}

export function derivePushClaimToken(
  rawEndpoint: string,
  secret = getPushSealSecret(),
): { token: string; tokenHash: string } {
  if (!secret || secret.length < 16) throw new Error("PUSH_SEAL_SECRET_MISSING");
  const key = Buffer.from(
    hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.from("jj-house-push-claim-v1", "utf8"), Buffer.alloc(0), 32),
  );
  const token = createHmac("sha256", key).update(rawEndpoint.trim(), "utf8").digest("base64url");
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  return { token, tokenHash };
}

export function isBarkResponseOk(httpOk: boolean, parsedJson: unknown): boolean {
  if (!httpOk || !parsedJson || typeof parsedJson !== "object") return false;
  return (parsedJson as { code?: unknown }).code === 200;
}

export function isAllowedWebPushEndpoint(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) =>
      suffix.startsWith(".") ? host.endsWith(suffix) : host === suffix,
    );
  } catch {
    return false;
  }
}

function getAllowedBarkHosts(extraHosts?: readonly string[]): Set<string> {
  const configured = (extraHosts ?? (process.env.BARK_ALLOWED_HOSTS?.split(",") ?? []))
    .map((h) => h.trim().toLowerCase())
    .filter((h) =>
      Boolean(h) &&
      h !== "localhost" &&
      !h.endsWith(".local") &&
      !h.endsWith(".internal") &&
      !h.endsWith(".lan") &&
      !/^[\d.]+$/.test(h) &&
      !h.includes(":"),
    );
  return new Set([...DEFAULT_ALLOWED_BARK_HOSTS, ...configured]);
}

export function normalizeBarkUrl(
  raw: string | null | undefined,
  operatorAllowedHosts?: readonly string[],
): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return null;
    const host = parsed.hostname.toLowerCase();
    const allowedHosts = getAllowedBarkHosts(operatorAllowedHosts);
    if (!allowedHosts.has(host)) return null;
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length < 1 || !/^[A-Za-z0-9_-]{12,64}$/.test(segments[0])) {
      return null;
    }
    return `${parsed.origin}/${segments[0]}`;
  } catch {
    return null;
  }
}

export function getPublicVapidKey(): string | null {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return null;
  return pub;
}

function createVapidJwt(audience: string, publicKeyB64: string, privateKeyB64: string): string {
  const pubBytes = fromBase64Url(publicKeyB64);
  const privBytes = fromBase64Url(privateKeyB64);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04 || privBytes.length !== 32) {
    throw new Error("INVALID_VAPID_KEYS");
  }
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: toBase64Url(pubBytes.subarray(1, 33)),
    y: toBase64Url(pubBytes.subarray(33, 65)),
    d: toBase64Url(privBytes),
  };
  const privateKey = createPrivateKey({ key: jwk, format: "jwk" });
  const header = toBase64Url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = toBase64Url(
    Buffer.from(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: process.env.VAPID_SUBJECT?.trim() || "mailto:house@jjhome.online",
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const signer = createSign("SHA256");
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign({ key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${signingInput}.${toBase64Url(sig)}`;
}

export function encryptWebPushPayload(
  plaintext: string,
  subscriberP256dh: string,
  subscriberAuth: string,
): Buffer {
  const uaPublic = fromBase64Url(subscriberP256dh);
  const authSecret = fromBase64Url(subscriberAuth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04 || authSecret.length < 12) {
    throw new Error("INVALID_SUBSCRIPTION_KEYS");
  }

  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0", "utf8"), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32));

  const salt = randomBytes(16);
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0", "utf8"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0", "utf8"), 12));

  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const padded = Buffer.concat([Buffer.from(plaintext, "utf8"), Buffer.from([0x02])]);
  const encrypted = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

  const header = Buffer.alloc(21 + asPublic.length);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  asPublic.copy(header, 21);

  return Buffer.concat([header, encrypted]);
}

async function sendSingleWebPush(sub: PushTargetKeys, payload: PushPayload): Promise<"ok" | "gone" | "failed" | "skip"> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey || !isAllowedWebPushEndpoint(sub.endpoint)) return "skip";

  const origin = new URL(sub.endpoint).origin;
  const jwt = createVapidJwt(origin, publicKey, privateKey);
  const body = encryptWebPushPayload(JSON.stringify(payload), sub.p256dh, sub.auth);

  const response = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${jwt}, k=${publicKey}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
    },
    body: new Uint8Array(body),
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (response.status === 404 || response.status === 410) return "gone";
  if (!response.ok) return "failed";
  return "ok";
}

async function sendBarkNotification(barkBaseUrl: string, payload: PushPayload): Promise<boolean> {
  const safeBase = normalizeBarkUrl(barkBaseUrl);
  if (!safeBase) return false;
  const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || "";
  const jumpUrl = payload.url && siteOrigin && payload.url.startsWith("/") && !payload.url.startsWith("//")
    ? `${siteOrigin}${payload.url}`
    : undefined;
  const response = await fetch(safeBase, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      title: payload.title,
      body: payload.body,
      group: "快乐小屋",
      ...(jumpUrl ? { url: jumpUrl } : {}),
    }),
    redirect: "error",
    signal: AbortSignal.timeout(3500),
  });
  if (!response.ok) return false;
  try {
    const body = (await response.json()) as unknown;
    return isBarkResponseOk(response.ok, body);
  } catch {
    return false;
  }
}

export async function notifyLinkedPartner(
  supabase: SupabaseServerClient,
  payload: PushPayload,
  sendWechat: typeof sendWechatNotice,
): Promise<void> {
  try {
    if (!isPushChannelConfigured()) return;
    const { data, error } = await supabase.rpc("get_partner_push_targets");
    if (error || !data || typeof data !== "object") return;
    const targets = data as {
      partner_id?: string | null;
      subscriptions?: SealedPushSubscriptionRow[];
      sealed_bark_url?: string | null;
      sealed_wechat_openid?: string | null;
      wechat_mode?: WechatMode;
    };
    const partnerId = targets.partner_id;
    if (!partnerId) return;

    const tasks: Promise<unknown>[] = [];

    if (targets.sealed_wechat_openid && payload.tag &&
        (targets.wechat_mode === "day" || targets.wechat_mode === "all")) {
      const openid = unsealPushValue(targets.sealed_wechat_openid, `wechat:${partnerId}`);
      if (openid) tasks.push(sendWechat(openid, payload.tag, targets.wechat_mode));
    }

    for (const row of (targets.subscriptions ?? []).slice(0, 5)) {
      const rawJson = unsealPushValue(row.sealed_target, `push-sub:${partnerId}`);
      if (!rawJson) continue;
      let sub: PushTargetKeys;
      try {
        sub = JSON.parse(rawJson) as PushTargetKeys;
      } catch {
        continue;
      }
      if (!sub?.endpoint || !sub?.p256dh || !sub?.auth) continue;
      const computedEndpointHash = hashPushEndpoint(sub.endpoint);
      tasks.push(
        sendSingleWebPush(sub, { ...payload, recipientId: partnerId })
          .then((status) => {
            if (status === "gone") {
              const { token } = derivePushPruneToken(computedEndpointHash, partnerId);
              return supabase.rpc("prune_partner_push_subscription", {
                p_id: row.id,
                p_prune_token: token,
              });
            }
            return null;
          })
          .catch(() => null),
      );
    }

    if (targets.sealed_bark_url) {
      const barkUrl = unsealPushValue(targets.sealed_bark_url, `bark-url:${partnerId}`);
      if (barkUrl) {
        tasks.push(sendBarkNotification(barkUrl, payload).catch(() => null));
      }
    }

    await Promise.allSettled(tasks);
  } catch {
    /* Push delivery is best-effort and never blocks primary writes. */
  }
}
