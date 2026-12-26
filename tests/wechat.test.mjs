import test from "node:test";
import assert from "node:assert/strict";
import { sendWechatNotice, wechatNotice } from "../lib/wechat-push.ts";
import { notifyLinkedPartner, sealPushValue } from "../lib/push-notify.ts";

test("WeChat quiet hours use Shanghai time and reject unknown events", () => {
  for (const [at, allowed] of [["14:59", true], ["15:00", false], ["23:59", false], ["00:00", true]]) {
    const now = new Date("2026-12-26T" + at + ":00Z");
    assert.equal(Boolean(wechatNotice("couple-report", "day", now)), allowed);
    assert.equal(wechatNotice("couple-report", "off", now), null);
    assert.ok(wechatNotice("couple-report", "all", now));
  }
  assert.equal(wechatNotice("private-note", "all"), null);
});

test("each supported partner event maps to a fixed site URL without metadata", () => {
  for (const tag of ["couple-report","report-react-private","couple-note","couple-mood-private",
    "mood-response-private","daily-note-reply-private","daily-note","wish-done-private","wish-new",
    "order-new","order-private","checkin-private"]) {
    const out = wechatNotice(tag, "all");
    assert.equal(new URL(out.url).origin, "https://jjhome.online");
    assert.doesNotMatch(JSON.stringify(out), /private/);
  }
});

test("a sealed WeChat target can only receive the matching partner's events", async () => {
  process.env.PUSH_SEAL_SECRET = "unit-test-only-fake-secret";
  const openid = "o_fake_openid_0000000000";
  const row = { partner_id: "partner", wechat_mode: "all", sealed_wechat_openid: sealPushValue(openid, "wechat:partner") };
  const db = { rpc: async () => ({ data: row }) };
  const sent = [];
  const run = () => notifyLinkedPartner(db, { title: "private", body: "private", tag: "couple-note", url: "https://invalid.test/" },
    async (...args) => { sent.push(args); return true; });
  await run();
  row.wechat_mode = "off";
  await run();
  row.wechat_mode = "all";
  row.partner_id = "wrong";
  await run();
  row.partner_id = null;
  await run();
  assert.deepEqual(sent, [[openid, "couple-note", "all"]]);
});

test("WeChat refreshes invalid tokens once, caches success and never repeats ambiguous sends", async (t) => {
  Object.assign(process.env, { WECHAT_APP_ID: "wxTest", WECHAT_APP_SECRET: "mock-secret", WECHAT_TEMPLATE_ID: "mock-template" });
  const replies = [{access_token:"one",expires_in:7200},{errcode:42001},{access_token:"two",expires_in:7200},{errcode:0,msgid:1}];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({url,options});
    if (!replies.length) throw Error("timeout");
    return Response.json(replies.shift());
  });
  const send = () => sendWechatNotice("o_fake_openid_0000000000", "couple-note", "all");
  assert.equal(await send(),true);
  assert.equal(await send(),false);
  assert.equal(calls.length,5);
  assert.ok(calls[4].url.endsWith("access_token=two"));
  assert.ok(calls.every(({url,options})=>new URL(url).origin==="https://api.weixin.qq.com" && options.redirect==="error"));
  assert.equal(JSON.parse(calls[3].options.body).url,"https://jjhome.online/#note-board");
});
