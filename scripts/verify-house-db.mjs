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
      if (name === "202612250001_house_maintenance.sql") {
        assert.ok(notifications.includes("reload schema"), "missing PostgREST schema reload");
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

  for (const [id, reward] of [[admin, 0], [partner, 2]]) {
    await asUser(id);
    const request = crypto.randomUUID();
    const send = async () => (await first(
      "select public.submit_report($1,null,null,null,'fixture',null,'other',$2) as report",
      [id + "/test.jpg", request]
    )).report;
    assert.equal((await send()).reward, reward);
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
} finally {
  await db.close();
}
