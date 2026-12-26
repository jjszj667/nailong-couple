// Server-side only. Never forward a Web Push title, body or user-supplied URL to WeChat.
export type WechatMode = "off" | "day" | "all";

export function hasWechatConfig() {
  return Boolean(process.env.WECHAT_APP_ID?.trim() && process.env.WECHAT_APP_SECRET?.trim()
    && process.env.WECHAT_TEMPLATE_ID?.trim());
}

const events: [RegExp, string, string, string][] = [
  [/^couple-report$/, "报备", "对方发来一条新报备", "/report"],
  [/^report-react-/, "报备回应", "你的报备有了新回应", "/report#reports"],
  [/^couple-note$/, "冰箱便利贴", "冰箱上多了一张新纸条", "/#note-board"],
  [/^couple-mood-/, "心情", "对方更新了心情", "/#mood"],
  [/^mood-response-/, "心情回应", "你的心情有了新回信", "/#mood"],
  [/^daily-note-reply-/, "今日一句", "有人回复了你的留言", "/#daily-note"],
  [/^daily-note$/, "今日一句", "对方写下了新留言", "/#daily-note"],
  [/^wish-done-/, "心愿", "有一个心愿实现了", "/wishes"],
  [/^wish-new$/, "心愿", "对方许下了新心愿", "/wishes"],
  [/^order-new$/, "兑换申请", "有新的兑换申请待查看", "/admin/orders"],
  [/^order-/, "兑换进度", "你的兑换状态有更新", "/orders"],
  [/^checkin-/, "吃饭签到", "对方更新了用餐记录", "/checkin"],
];

export function wechatNotice(tag: string, mode: WechatMode, now = new Date()) {
  const event = events.find(([pattern]) => pattern.test(tag));
  if (!event || (mode !== "day" && mode !== "all")) return null;
  const time = new Date(now.getTime() + 8 * 3600_000);
  if (mode === "day" && (time.getUTCHours() < 8 || time.getUTCHours() >= 23)) return null;
  const [, title, content, path] = event;
  return {
    url: "https://jjhome.online" + path,
    data: {
      title: { value: title },
      content: { value: content },
      time: { value: time.toISOString().slice(0,16).replace("T", " ") },
    },
  };
}

async function post(path: string, body: object, signal: AbortSignal) {
  const response = await fetch("https://api.weixin.qq.com/cgi-bin/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    cache: "no-store", redirect: "error", signal, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("WECHAT_HTTP_ERROR");
  return await response.json() as { errcode?: number; access_token?: string; expires_in?: number; msgid?: number };
}

let tokenCache: { appid: string; value: string; until: number } | undefined;

export async function sendWechatNotice(openid: string, tag: string, mode: WechatMode) {
  if (!hasWechatConfig() || !/^[\w-]{20,64}$/.test(openid)) return false;
  const notice = wechatNotice(tag, mode);
  if (!notice) return false;
  const appid = process.env.WECHAT_APP_ID!.trim();
  const signal = AbortSignal.timeout(5000);
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (tokenCache?.appid !== appid || tokenCache.until <= Date.now()) {
        const token = await post("stable_token", {
          grant_type: "client_credential", appid, secret: process.env.WECHAT_APP_SECRET!.trim(),
        }, signal);
        if (!token.access_token || token.errcode) return false;
        tokenCache = { appid, value: token.access_token, until: Date.now() + Math.max(0, (token.expires_in ?? 0) - 300) * 1000 };
      }
      const result = await post("message/template/send?access_token=" + encodeURIComponent(tokenCache.value), {
        touser: openid, template_id: process.env.WECHAT_TEMPLATE_ID!.trim(), ...notice,
      }, signal);
      // Only retry explicit token rejection. A timeout may already have delivered the message.
      if (![40001, 40014, 42001].includes(result.errcode ?? -1)) return result.errcode === 0 && !!result.msgid;
      tokenCache = undefined;
    }
  } catch {
    // The underlying error can include a URL with the access token.
  }
  return false;
}
