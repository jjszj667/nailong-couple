// In-memory PostgreSQL only. No Supabase URL, credentials, or live data.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const db = new PGlite({ extensions: { pgcrypto } });
const admin = crypto.randomUUID();
const partner = crypto.randomUUID();
const other = crypto.randomUUID();
const product = crypto.randomUUID();
const asUser = id => db.exec(`set fixture.id = '${id}'`);
const first = async (sql, args) => (await db.query(sql, args)).rows[0];

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create schema storage;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('fixture.id', true), '')::uuid
    $$;
    create table storage.buckets(id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(), name text, bucket_id text,
      owner uuid, created_at timestamptz default now(), metadata jsonb);
    create function storage.foldername(text) returns text[] language sql as $$
      select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1]
    $$;
  `);
  const notifications = [];
  const stopListening = await db.listen("pgrst", payload => notifications.push(payload));
  for (const dir of ["migrations", "tests"]) {
    const root = "supabase/" + dir;
    for (const name of readdirSync(root).filter(n => n.endsWith(".sql")).sort()) {
      notifications.length = 0;
      await db.exec(readFileSync(root + "/" + name, "utf8"));
      if (name === "202612250001_house_maintenance.sql" || name === "202612260001_house_features.sql") {
        assert.ok(notifications.includes("reload schema"), `missing PostgREST schema reload in ${name}`);
      }
      if (name === "202612260001_house_features.sql") {
        // Verify repeat-execution idempotency explicitly.
        await db.exec(readFileSync(root + "/" + name, "utf8"));
      }
      console.log("PASS", name);
    }
  }
  await stopListening();
  await db.exec(`
    grant usage on schema auth, storage to authenticated;
    grant select on all tables in schema public to authenticated;
    grant select, insert on storage.objects to authenticated;
    grant insert, update on public.places, public.wishes to authenticated;
    alter table storage.objects enable row level security;
    grant insert, update, delete on public.products, public.product_mystery_details to authenticated;
    insert into auth.users(id,email) values ('${admin}','a@example.test'), ('${partner}','b@example.test'), ('${other}','c@example.test');
    update public.profiles set role='admin' where id='${admin}';
    update public.relationship_settings set partner_a_id='${admin}', partner_b_id='${partner}';
    insert into public.memory_photos(user_id,photo_date,image_url,deleted_at) values
      ('${partner}',current_date,'${partner}/live.jpg',null),
      ('${partner}',current_date,'${partner}/recent.jpg',now()-interval '29 days'),
      ('${partner}',current_date,'${partner}/expired.jpg',now()-interval '31 days');
    insert into public.places(created_by,visit_date,title,place_name,deleted_at)
      values ('${partner}',current_date,'fixture','fixture',now()-interval '31 days');
    insert into storage.objects(name,bucket_id,created_at)
      select image_url,'life-images',now()-interval '32 days' from public.memory_photos;
    insert into storage.objects(name,bucket_id) values
      ('${admin}/test.jpg','report-images'), ('${partner}/test.jpg','report-images');
    insert into public.moods(user_id,mood_date,value,note) values
      ('${partner}',current_date,'pleasant','今天开心'),
      ('${admin}',current_date,'very_pleasant','我也开心'),
      ('${other}',current_date,'neutral','路人心情');
    insert into public.daily_notes(user_id,note_date,content) values
      ('${partner}',current_date,'今晚想喝热汤');
    insert into public.calendar_events(created_by,title,event_date,repeat_type) values
      ('${admin}','一周年纪念',current_date,'yearly');
    grant insert, update on public.daily_notes to authenticated;
    set role authenticated;
  `);
  const visible = async () => (await db.query("select name from storage.objects where bucket_id='life-images'")).rows;
  const purge = async () => (await first("select public.purge_expired_house_trash() as result")).result;
  await asUser(other);
  assert.deepEqual(await visible(), []);
  await asUser(partner);
  assert.equal((await visible()).length, 3);
  await assert.rejects(purge, /ADMIN_REQUIRED/);
  await asUser(admin);
  assert.deepEqual(await visible(), [{ name: partner + "/live.jpg" }]);
  assert.deepEqual(await purge(), { count: 2, life: [partner + "/expired.jpg"], reports: [] });
  assert.equal((await purge()).count, 0);
  await asUser(partner);
  assert.equal((await first("select count(*)::int as n from memory_photos where deleted_at is not null")).n, 1);
  console.log("PASS photo visibility, trash retention and repeat cleanup");

  let partnerReportId;
  for (const [id, reward] of [[admin, 0], [partner, 2]]) {
    await asUser(id);
    const request = crypto.randomUUID();
    const send = async () => (await first(
      "select public.submit_report($1,null,null,null,'fixture',null,'other',$2) as report",
      [id + "/test.jpg", request]
    )).report;
    const created = await send();
    assert.equal(created.reward, reward);
    if (id === partner) partnerReportId = created.id;
    assert.equal((await send()).replayed, true);
  }
  console.log("PASS manual location, reward rules and replay");

  const save = (create, type, detail) => first("select public.save_house_product($1,$2,$3,$4)", [
    product, create, JSON.stringify({ name: type, product_type: type, mystery_hint: "", price: 20, stock: 1,
      category: "other", status: "active", is_hidden: false, is_featured: false, description: "fixture" }),
    detail && JSON.stringify(detail),
  ]);
  await assert.rejects(() => save(true, "normal", null), /ADMIN_REQUIRED/);
  await asUser(admin);
  await save(true, "normal", null);
  await assert.rejects(() => save(false, "mystery", {}), /not-null constraint/);
  const lookup = () => first("select name from products where id=$1", [product]);
  assert.equal((await lookup()).name, "normal");
  await save(false, "mystery", { surprise_title: "title", surprise_content: "content" });
  assert.equal((await lookup()).name, "mystery");
  console.log("PASS product and mystery detail rollback");

  await asUser(partner);
  const place = await first("insert into places(created_by,visit_date,title,place_name) values ($1,current_date,'trip','park') returning id", [partner]);
  const wish = await first("insert into wishes(user_id,title) values ($1,'gift') returning id", [partner]);
  const placePath = admin + "/places/2026/12/p.jpg";
  const wishPath = admin + "/wishes/2026/12/w.jpg";
  const shared = async () => (await visible()).map(row => row.name).filter(path => path.startsWith(admin + "/")).sort();
  await asUser(admin);
  await db.query("insert into storage.objects(name,bucket_id) values ($1,'life-images'),($2,'life-images'),($3,'life-images')",
    [placePath, wishPath, admin + "/places/2026/12/private.jpg"]);
  assert.equal((await first("update places set image_url=$1 where id=$2 returning created_by", [placePath, place.id])).created_by, partner);
  assert.equal((await first("update wishes set image_url=$1 where id=$2 returning user_id", [wishPath, wish.id])).user_id, partner);
  await asUser(partner);
  assert.deepEqual(await shared(), [placePath, wishPath]);
  await first("update places set title='new title' where id=$1", [place.id]);
  await assert.rejects(() => first("update places set image_url=$1 where id=$2", [admin + "/places/2026/12/private.jpg", place.id]), /INVALID_LIFE_IMAGE/);
  await asUser(other);
  assert.deepEqual(await visible(), []);
  await assert.rejects(() => first("insert into wishes(user_id,title,image_url) values ($1,'other',$2)", [other, wishPath]), /INVALID_LIFE_IMAGE/);
  await asUser(partner);
  await first("update places set deleted_at=now() where id=$1", [place.id]);
  assert.deepEqual(await shared(), [wishPath]);
  console.log("PASS admin replacement photos, private paths, unrelated users and deleted places");

  // 202612260001_house_features: report reactions, two-way mood/daily-note/fridge notes, unlinked isolation & sealed push
  await asUser(other);
  assert.equal((await db.query("select * from relationship_settings")).rows.length, 0);
  assert.equal((await db.query("select * from calendar_events")).rows.length, 0);
  await assert.rejects(() => first("select public.save_report_reaction($1,'hug','偷看')", [partnerReportId]), /REPORT_PAIR_REQUIRED/);
  await asUser(admin);
  await first("select public.save_report_reaction($1,'hug','收到啦，注意安全')", [partnerReportId]);
  await asUser(partner);
  assert.equal((await first("select comment from report_reactions where report_id=$1", [partnerReportId])).comment, "收到啦，注意安全");
  // Clearing comment via p_keep_comment = false keeps sticker; empty emoji deletes reaction even with comment.
  await asUser(admin);
  await first("select public.save_report_reaction($1,'hug','',false)", [partnerReportId]);
  assert.equal((await first("select comment from report_reactions where report_id=$1", [partnerReportId])).comment, null);
  await first("select public.save_report_reaction($1,'heart','再补一句')", [partnerReportId]);
  await first("select public.save_report_reaction($1,'',null,true)", [partnerReportId]);
  assert.equal((await db.query("select * from report_reactions where report_id=$1", [partnerReportId])).rows.length, 0);
  await first("select public.save_report_reaction($1,'hug','收到啦，注意安全')", [partnerReportId]);
  await asUser(other);
  assert.equal((await db.query("select * from report_reactions")).rows.length, 0);

  await asUser(partner);
  const adminMood = await first("select id from moods where user_id=$1", [admin]);
  const partnerMood = await first("select id from moods where user_id=$1", [partner]);
  await assert.rejects(() => first("select public.respond_to_mood($1,'自己夸自己',0)", [partnerMood.id]), /CANNOT_RESPOND_SELF/);
  await assert.rejects(() => first("select public.respond_to_mood($1,'偷发金币',5)", [adminMood.id]), /ADMIN_REQUIRED/);
  await first("select public.respond_to_mood($1,'抱抱你，今天也超棒',0)", [adminMood.id]);
  await asUser(other);
  const otherMood = await first("select id from moods where user_id=$1", [other]);
  await assert.rejects(() => first("select public.respond_to_mood($1,'路人回复',0)", [partnerMood.id]), /PARTNER_REQUIRED/);
  await asUser(admin);
  // Even admin cannot respond to or reward an unlinked third account's mood.
  await assert.rejects(() => first("select public.respond_to_mood($1,'越界发币',5)", [otherMood.id]), /PARTNER_REQUIRED/);
  assert.equal((await first("select content from mood_responses where mood_id=$1", [adminMood.id])).content, "抱抱你，今天也超棒");
  await first("select public.respond_to_mood($1,'摸摸头奖励你',3)", [partnerMood.id]);
  // Updating text later from compact form (p_coin_reward = 0) preserves paid coin_reward without throwing
  await first("select public.respond_to_mood($1,'摸摸头奖励你（更新文案）',0)", [partnerMood.id]);
  await assert.rejects(() => first("select public.respond_to_mood($1,'试图改金额',8)", [partnerMood.id]), /RESPONSE_REWARD_IMMUTABLE/);
  await asUser(partner);
  assert.equal((await first("select coin_reward from mood_responses where mood_id=$1", [partnerMood.id])).coin_reward, 3);

  // Daily note reply guard: author cannot spoof or overwrite reply columns directly, but can still edit own content.
  const partnerNote = await first("select id from daily_notes where user_id=$1", [partner]);
  await assert.rejects(() => first("select public.reply_to_daily_note($1,'自言自语')", [partnerNote.id]), /PARTNER_REQUIRED/);
  await assert.rejects(
    () => first("insert into daily_notes(user_id,note_date,content,reply_content) values ($1,current_date-1,'昨日','伪造伴侣回复')", [partner]),
    /REPLY_WRITE_FORBIDDEN/,
  );
  await asUser(admin);
  await first("select public.reply_to_daily_note($1,'好呀，下班买排骨')", [partnerNote.id]);
  await asUser(partner);
  await assert.rejects(
    () => first("update daily_notes set reply_content='篡改回复' where id=$1", [partnerNote.id]),
    /REPLY_WRITE_FORBIDDEN/,
  );
  await assert.rejects(
    () => first("update daily_notes set reply_content=null where id=$1", [partnerNote.id]),
    /REPLY_WRITE_FORBIDDEN/,
  );
  await first("update daily_notes set content='今晚想喝排骨玉米汤' where id=$1", [partnerNote.id]);
  const updatedNote = await first("select content, reply_content, reply_by from daily_notes where id=$1", [partnerNote.id]);
  assert.equal(updatedNote.content, "今晚想喝排骨玉米汤");
  assert.equal(updatedNote.reply_content, "好呀，下班买排骨");
  assert.equal(updatedNote.reply_by, admin);

  const sticky = (await first("select public.post_couple_note('冰箱贴','记得吃水果') as id")).id;
  await asUser(other);
  assert.equal((await db.query("select * from announcements where is_active=true")).rows.length, 0);
  await assert.rejects(() => first("select public.post_couple_note('闯入','内容')"), /PARTNER_REQUIRED/);
  await assert.rejects(() => first("select public.dismiss_couple_note($1)", [sticky]), /PARTNER_REQUIRED/);
  await asUser(admin);
  await first("select public.dismiss_couple_note($1)", [sticky]);
  assert.equal((await first("select is_active from announcements where id=$1", [sticky])).is_active, false);

  // Server-sealed push targets, cryptographic device-ownership proof & prune token verification
  const { createHash } = await import("node:crypto");
  const pruneToken = "server-derived-secret-prune-token-demo";
  const pruneTokenHash = createHash("sha256").update(pruneToken, "utf8").digest("hex");
  const claimToken = "server-derived-secret-device-claim-token-demo";
  const claimTokenHash = createHash("sha256").update(claimToken, "utf8").digest("hex");
  const forgedClaimToken = "attacker-forged-device-claim-token-000000";
  const forgedClaimHash = createHash("sha256").update(forgedClaimToken, "utf8").digest("hex");
  const endpointHash = createHash("sha256").update("https://fcm.googleapis.com/fcm/send/demo", "utf8").digest("hex");
  await asUser(partner);
  await first(
    "select public.register_push_subscription($1,'v1.opaqueCiphertextIv.opaqueCiphertextBody.opaqueAuthTag0000',$2,$3,$4,'Edge/Win')",
    [endpointHash, pruneTokenHash, claimTokenHash, claimToken],
  );
  // Unauthorized cross-account replacement without valid server device claim proof is rejected!
  await asUser(admin);
  await assert.rejects(
    () =>
      first(
        "select public.register_push_subscription($1,'v1.hijackIv00000000.hijackBody0000000000.hijackTag0000000',$2,$3,$4,'Edge/Win')",
        [endpointHash, pruneTokenHash, forgedClaimHash, forgedClaimToken],
      ),
    /INVALID_DEVICE_PROOF/,
  );
  await assert.rejects(
    () => first("select public.sync_device_push_owner($1,$2)", [endpointHash, forgedClaimToken]),
    /INVALID_DEVICE_PROOF/,
  );
  // Authorized session-change check on the real physical browser (with server claim proof) evicts stale owner:
  assert.equal((await first("select public.sync_device_push_owner($1,$2) as s", [endpointHash, claimToken])).s, "evicted");
  assert.equal((await first("select public.get_partner_push_targets() as t")).t.subscriptions.length, 0);
  // Re-register for partner, then test authorized server re-bind & prune verification
  await asUser(partner);
  await first(
    "select public.register_push_subscription($1,'v1.opaqueCiphertextIv.opaqueCiphertextBody.opaqueAuthTag0000',$2,$3,$4,'Edge/Win')",
    [endpointHash, pruneTokenHash, claimTokenHash, claimToken],
  );
  assert.equal((await first("select public.sync_device_push_owner($1,$2) as s", [endpointHash, claimToken])).s, "owned");
  const subRow = await first("select id from push_subscriptions where endpoint_hash=$1", [endpointHash]);
  await first(
    "insert into user_notification_channels(user_id,sealed_bark_url,bark_hint,enabled) values ($1,'v1.opaqueBarkIv0000.opaqueBarkCiphertextBody.opaqueBarkTag000','https://api.day.app/****StUv',true)",
    [partner],
  );
  await asUser(other);
  assert.equal((await db.query("select * from push_subscriptions")).rows.length, 0);
  assert.deepEqual((await first("select public.get_partner_push_targets() as t")).t, {
    partner_id: null,
    subscriptions: [],
    sealed_bark_url: null,
  });
  await assert.rejects(
    () => first("select public.prune_partner_push_subscription($1,$2)", [subRow.id, pruneToken]),
    /PARTNER_REQUIRED/,
  );
  await asUser(admin);
  const targets = (await first("select public.get_partner_push_targets() as t")).t;
  assert.equal(targets.partner_id, partner);
  assert.equal(targets.subscriptions.length, 1);
  assert.equal(targets.subscriptions[0].endpoint, undefined);
  assert.equal(targets.subscriptions[0].endpoint_hash, undefined);
  assert.equal(targets.bark_hint, undefined);
  assert.ok(targets.sealed_bark_url.startsWith("v1."));
  assert.equal(targets.wechat_mode, "off");
  assert.equal(targets.sealed_wechat_openid, null);
  const sealedWechat = "v1.opaqueWechatIv.opaqueWechatBody.opaqueWechatTag";
  await asUser(partner);
  await db.query("update user_notification_channels set enabled=false, wechat_mode='day', sealed_wechat_openid=$1 where user_id=$2", [sealedWechat, partner]);
  await asUser(other);
  assert.equal((await first("select public.get_partner_push_targets() as t")).t.sealed_wechat_openid, undefined);
  assert.equal((await db.query("select user_id from user_notification_channels")).rows.length, 0);
  await asUser(admin);
  const wechatOnly = (await first("select public.get_partner_push_targets() as t")).t;
  assert.equal(wechatOnly.wechat_mode, "day");
  assert.equal(wechatOnly.sealed_wechat_openid, sealedWechat);
  assert.equal(wechatOnly.sealed_bark_url, null);
  await asUser(partner);
  await db.query("update user_notification_channels set enabled=true, wechat_mode='off' where user_id=$1", [partner]);
  await asUser(admin);
  const barkOnly = (await first("select public.get_partner_push_targets() as t")).t;
  assert.equal(barkOnly.sealed_wechat_openid, null);
  assert.equal(barkOnly.sealed_bark_url, targets.sealed_bark_url);
  // Partner cannot delete subscription without the server-only prune token!
  await assert.rejects(
    () => first("select public.prune_partner_push_subscription($1,'client-guessed-forged-token-12345')", [subRow.id]),
    /INVALID_PRUNE_TOKEN/,
  );
  // Server presenting valid prune token succeeds on 410 cleanup.
  await first("select public.prune_partner_push_subscription($1,$2)", [subRow.id, pruneToken]);
  assert.equal((await first("select public.get_partner_push_targets() as t")).t.subscriptions.length, 0);
  console.log("PASS report reactions, unlinked isolation, reply column guard, and server-sealed push");
} finally {
  await db.close();
}
