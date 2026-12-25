begin;
set local lock_timeout = '5s';

-- Require the December maintenance migration first.
do $$
begin
  if to_regprocedure('public.guard_life_image_reference()') is null then
    raise exception 'Apply 202612250001_house_maintenance first';
  end if;
end $$;

create or replace function public.is_couple_member(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and exists (
    select 1 from public.relationship_settings r
    where r.id
      and r.partner_a_id is not null
      and r.partner_b_id is not null
      and r.partner_a_id <> r.partner_b_id
      and p_user in (r.partner_a_id, r.partner_b_id)
  );
$$;

create or replace function public.are_linked_partners(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_a is not null and p_b is not null and p_a <> p_b and exists (
    select 1 from public.relationship_settings r
    where r.id and (
      (r.partner_a_id = p_a and r.partner_b_id = p_b)
      or (r.partner_b_id = p_a and r.partner_a_id = p_b)
    )
  );
$$;

-- Tighten legacy read/write policies on relationship_settings, calendar_events, and announcements
-- so unlinked third accounts cannot read couple anniversaries, relationship metadata, or sticky notes.
drop policy if exists "relationship_authenticated_read" on public.relationship_settings;
create policy "relationship_authenticated_read" on public.relationship_settings
for select to authenticated using (
  public.is_couple_member(auth.uid()) or public.is_admin(auth.uid())
);

drop policy if exists "calendar_events_authenticated_read" on public.calendar_events;
create policy "calendar_events_authenticated_read" on public.calendar_events
for select to authenticated using (
  public.is_couple_member(auth.uid()) or public.is_admin(auth.uid())
);

drop policy if exists "calendar_events_insert_own" on public.calendar_events;
create policy "calendar_events_insert_own" on public.calendar_events
for insert to authenticated with check (
  created_by = auth.uid()
  and (public.is_couple_member(auth.uid()) or public.is_admin(auth.uid()))
);

drop policy if exists "calendar_events_update_owner_or_admin" on public.calendar_events;
create policy "calendar_events_update_owner_or_admin" on public.calendar_events
for update to authenticated
using (
  (created_by = auth.uid() and public.is_couple_member(auth.uid()))
  or public.is_admin(auth.uid())
)
with check (
  (created_by = auth.uid() and public.is_couple_member(auth.uid()))
  or public.is_admin(auth.uid())
);

drop policy if exists "calendar_events_delete_owner_or_admin" on public.calendar_events;
create policy "calendar_events_delete_owner_or_admin" on public.calendar_events
for delete to authenticated using (
  (created_by = auth.uid() and public.is_couple_member(auth.uid()))
  or public.is_admin(auth.uid())
);

drop policy if exists "announcements_read_active_or_admin" on public.announcements;
create policy "announcements_read_active_or_admin" on public.announcements
for select to authenticated using (
  (is_active = true and public.is_couple_member(auth.uid()))
  or public.is_admin(auth.uid())
);

-- 1. Couple report reactions (preset stickers + short one-line comment).
create table if not exists public.report_reactions (
  report_id uuid not null references public.couple_reports(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('received', 'hug', 'pat', 'eat', 'safe', 'heart')),
  comment text check (comment is null or char_length(comment) <= 100),
  updated_at timestamptz not null default now(),
  primary key (report_id, user_id)
);

alter table public.report_reactions enable row level security;
revoke all on public.report_reactions from public, anon, authenticated;
grant select, insert, update, delete on public.report_reactions to authenticated;

drop policy if exists report_reactions_couple_read on public.report_reactions;
create policy report_reactions_couple_read on public.report_reactions
for select to authenticated using (
  public.is_couple_member(auth.uid())
  and exists (
    select 1 from public.couple_reports c
    where c.id = report_reactions.report_id and c.deleted_at is null
  )
);

drop policy if exists report_reactions_own_insert on public.report_reactions;
create policy report_reactions_own_insert on public.report_reactions
for insert to authenticated with check (
  user_id = auth.uid()
  and public.is_couple_member(auth.uid())
  and exists (
    select 1 from public.couple_reports c
    where c.id = report_reactions.report_id and c.deleted_at is null
  )
);

drop policy if exists report_reactions_own_update on public.report_reactions;
create policy report_reactions_own_update on public.report_reactions
for update to authenticated
using (user_id = auth.uid() and public.is_couple_member(auth.uid()))
with check (
  user_id = auth.uid()
  and public.is_couple_member(auth.uid())
  and exists (
    select 1 from public.couple_reports c
    where c.id = report_reactions.report_id and c.deleted_at is null
  )
);

drop policy if exists report_reactions_own_delete on public.report_reactions;
create policy report_reactions_own_delete on public.report_reactions
for delete to authenticated using (
  user_id = auth.uid() and public.is_couple_member(auth.uid())
);

drop function if exists public.save_report_reaction(uuid, text, text);
create or replace function public.save_report_reaction(
  p_report_id uuid,
  p_emoji text,
  p_comment text default null,
  p_keep_comment boolean default true
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  u uuid := auth.uid();
  cleaned_comment text := nullif(left(trim(coalesce(p_comment, '')), 100), '');
begin
  if u is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_couple_member(u) then raise exception 'REPORT_PAIR_REQUIRED'; end if;
  if p_emoji is null or trim(p_emoji) = '' then
    delete from public.report_reactions where report_id = p_report_id and user_id = u;
    return;
  end if;
  insert into public.report_reactions(report_id, user_id, emoji, comment, updated_at)
  values (p_report_id, u, trim(p_emoji), cleaned_comment, now())
  on conflict (report_id, user_id) do update set
    emoji = excluded.emoji,
    comment = case
      when p_keep_comment then coalesce(excluded.comment, public.report_reactions.comment)
      else excluded.comment
    end,
    updated_at = now();
end $$;

-- 2. Two-way mood responses (strictly between linked partners; coin reward remains admin->partner only).
drop policy if exists "mood_responses_read_recipient_or_admin" on public.mood_responses;
create policy "mood_responses_read_recipient_or_admin" on public.mood_responses
for select to authenticated using (
  to_user_id = auth.uid() or from_user_id = auth.uid() or public.is_admin(auth.uid())
);

create or replace function public.respond_to_mood(
  p_mood_id uuid,
  p_content text,
  p_coin_reward integer default 0
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_is_admin boolean := public.is_admin(v_actor);
  v_mood public.moods%rowtype;
  v_response public.mood_responses%rowtype;
  v_response_id uuid;
  v_transaction_id uuid;
  v_reward integer := coalesce(p_coin_reward, 0);
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if char_length(trim(coalesce(p_content, ''))) not between 1 and 300 then
    raise exception 'INVALID_RESPONSE';
  end if;
  if v_reward < 0 or v_reward > 100000 then
    raise exception 'INVALID_REWARD';
  end if;

  select * into v_mood from public.moods where id = p_mood_id for update;
  if not found then raise exception 'MOOD_NOT_FOUND'; end if;
  if v_mood.user_id = v_actor then raise exception 'CANNOT_RESPOND_SELF'; end if;
  if not public.are_linked_partners(v_actor, v_mood.user_id) then
    raise exception 'PARTNER_REQUIRED';
  end if;
  if v_reward > 0 and (not v_is_admin or public.is_admin(v_mood.user_id)) then
    raise exception 'ADMIN_REQUIRED';
  end if;

  select * into v_response from public.mood_responses where mood_id = p_mood_id for update;
  if found then
    if v_response.reward_transaction_id is not null and v_reward > 0 and v_reward <> v_response.coin_reward then
      raise exception 'RESPONSE_REWARD_IMMUTABLE';
    end if;
    if v_response.reward_transaction_id is null and v_response.coin_reward = 0 and v_reward > 0 then
      v_transaction_id := public.perform_wallet_change(
        v_mood.user_id, v_reward, 0, 'income', 'mood_response_reward',
        '心情回应奖励', null, null, v_actor, v_response.id::text
      );
    else
      v_transaction_id := v_response.reward_transaction_id;
    end if;
    update public.mood_responses set
      from_user_id = v_actor,
      content = trim(p_content),
      coin_reward = case when reward_transaction_id is null then v_reward else coin_reward end,
      reward_transaction_id = coalesce(reward_transaction_id, v_transaction_id)
    where id = v_response.id returning id into v_response_id;
  else
    insert into public.mood_responses (mood_id, from_user_id, to_user_id, content, coin_reward)
    values (p_mood_id, v_actor, v_mood.user_id, trim(p_content), v_reward)
    returning id into v_response_id;
    if v_reward > 0 then
      v_transaction_id := public.perform_wallet_change(
        v_mood.user_id, v_reward, 0, 'income', 'mood_response_reward',
        '心情回应奖励', null, null, v_actor, v_response_id::text
      );
      update public.mood_responses set reward_transaction_id = v_transaction_id where id = v_response_id;
    end if;
  end if;
  return v_response_id;
end $$;

-- 3. Two-way daily note reply (with column-level trigger guard against author forgery/overwrite) & fridge sticky notes.
alter table public.daily_notes
  add column if not exists reply_content text check (reply_content is null or char_length(reply_content) <= 200),
  add column if not exists reply_by uuid references public.profiles(id) on delete set null,
  add column if not exists reply_at timestamptz;

create or replace function public.guard_daily_note_reply_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.reply_content is not null or new.reply_by is not null or new.reply_at is not null then
        raise exception 'REPLY_WRITE_FORBIDDEN';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.reply_content is distinct from old.reply_content
         or new.reply_by is distinct from old.reply_by
         or new.reply_at is distinct from old.reply_at then
        raise exception 'REPLY_WRITE_FORBIDDEN';
      end if;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists daily_notes_guard_reply on public.daily_notes;
create trigger daily_notes_guard_reply
before insert or update on public.daily_notes
for each row execute function public.guard_daily_note_reply_columns();

create or replace function public.reply_to_daily_note(
  p_note_id uuid,
  p_reply text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_note public.daily_notes%rowtype;
  v_text text := nullif(trim(coalesce(p_reply, '')), '');
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if v_text is not null and char_length(v_text) > 200 then
    raise exception 'INVALID_RESPONSE';
  end if;
  select * into v_note from public.daily_notes where id = p_note_id for update;
  if not found then raise exception 'NOTE_NOT_FOUND'; end if;
  if not public.are_linked_partners(v_actor, v_note.user_id) then
    raise exception 'PARTNER_REQUIRED';
  end if;
  update public.daily_notes set
    reply_content = v_text,
    reply_by = case when v_text is null then null else v_actor end,
    reply_at = case when v_text is null then null else now() end
  where id = p_note_id;
end $$;

alter table public.announcements
  add column if not exists author_id uuid references public.profiles(id) on delete set null;

create or replace function public.post_couple_note(
  p_title text,
  p_content text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_title text := trim(coalesce(p_title, ''));
  v_body text := trim(coalesce(p_content, ''));
  v_id uuid;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_couple_member(v_actor) then
    raise exception 'PARTNER_REQUIRED';
  end if;
  if char_length(v_title) not between 1 and 80 or char_length(v_body) not between 1 and 1000 then
    raise exception 'INVALID_NOTE';
  end if;
  update public.announcements set is_active = false where is_active = true;
  insert into public.announcements (title, content, is_active, author_id)
  values (v_title, v_body, true, v_actor)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.dismiss_couple_note(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_couple_member(v_actor) then
    raise exception 'PARTNER_REQUIRED';
  end if;
  update public.announcements set is_active = false where id = p_id;
end $$;

-- 4. Server-sealed PWA Web Push subscriptions & Bark notification channel.
-- Credentials (endpoint, p256dh, auth, bark_url) are AES-256-GCM sealed by the Next.js server
-- before insert, so authenticated browser clients can never extract partner push secrets.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  endpoint_hash text not null check (endpoint_hash ~ '^[0-9a-f]{64}$'),
  sealed_target text not null check (char_length(sealed_target) between 32 and 4000),
  prune_token_hash text not null check (prune_token_hash ~ '^[0-9a-f]{64}$'),
  claim_token_hash text not null check (claim_token_hash ~ '^[0-9a-f]{64}$'),
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (endpoint_hash)
);

drop function if exists public.register_push_subscription(text, text, text, text);
create or replace function public.register_push_subscription(
  p_endpoint_hash text,
  p_sealed_target text,
  p_prune_token_hash text,
  p_claim_token_hash text,
  p_claim_token text,
  p_user_agent text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_verified_claim text;
  v_upserted_id uuid;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_couple_member(v_actor) then raise exception 'PARTNER_REQUIRED'; end if;
  if p_claim_token is null or char_length(p_claim_token) < 16 or p_claim_token_hash is null then
    raise exception 'INVALID_DEVICE_PROOF';
  end if;
  v_verified_claim := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_claim_token, 'UTF8')), 'hex');
  if v_verified_claim <> p_claim_token_hash then
    raise exception 'INVALID_DEVICE_PROOF';
  end if;

  insert into public.push_subscriptions (
    user_id, endpoint_hash, sealed_target, prune_token_hash, claim_token_hash, user_agent, updated_at
  )
  values (
    v_actor, p_endpoint_hash, p_sealed_target, p_prune_token_hash, p_claim_token_hash, p_user_agent, now()
  )
  on conflict (endpoint_hash) do update set
    user_id = v_actor,
    sealed_target = excluded.sealed_target,
    prune_token_hash = excluded.prune_token_hash,
    claim_token_hash = excluded.claim_token_hash,
    user_agent = excluded.user_agent,
    updated_at = now()
  where public.push_subscriptions.claim_token_hash = v_verified_claim
  returning id into v_upserted_id;

  if v_upserted_id is null then
    raise exception 'INVALID_DEVICE_PROOF';
  end if;
end $$;

create or replace function public.sync_device_push_owner(
  p_endpoint_hash text,
  p_claim_token text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_verified_claim text;
  v_existing public.push_subscriptions%rowtype;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_endpoint_hash is null or p_claim_token is null or char_length(p_claim_token) < 16 then
    raise exception 'INVALID_DEVICE_PROOF';
  end if;
  select * into v_existing from public.push_subscriptions where endpoint_hash = p_endpoint_hash for update;
  if not found then
    return 'unregistered';
  end if;
  v_verified_claim := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_claim_token, 'UTF8')), 'hex');
  if v_verified_claim <> v_existing.claim_token_hash then
    raise exception 'INVALID_DEVICE_PROOF';
  end if;
  if v_existing.user_id = v_actor then
    return 'owned';
  end if;
  delete from public.push_subscriptions where id = v_existing.id;
  return 'evicted';
end $$;

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists push_subscriptions_owner_all on public.push_subscriptions;
create policy push_subscriptions_owner_all on public.push_subscriptions
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create table if not exists public.user_notification_channels (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  sealed_bark_url text check (sealed_bark_url is null or char_length(sealed_bark_url) between 32 and 2000),
  bark_hint text check (bark_hint is null or char_length(bark_hint) <= 80),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_notification_channels enable row level security;
revoke all on public.user_notification_channels from public, anon, authenticated;
grant select, insert, update, delete on public.user_notification_channels to authenticated;

drop policy if exists notification_channels_owner_all on public.user_notification_channels;
create policy notification_channels_owner_all on public.user_notification_channels
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create or replace function public.get_partner_push_targets()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_partner uuid;
  v_subs jsonb;
  v_sealed_bark text;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  select case
    when r.partner_a_id = v_actor then r.partner_b_id
    when r.partner_b_id = v_actor then r.partner_a_id
  end into v_partner
  from public.relationship_settings r
  where r.id
    and r.partner_a_id is not null
    and r.partner_b_id is not null
    and r.partner_a_id <> r.partner_b_id;

  if v_partner is null or v_partner = v_actor then
    return jsonb_build_object('partner_id', null, 'subscriptions', '[]'::jsonb, 'sealed_bark_url', null);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id,
    'sealed_target', s.sealed_target
  )), '[]'::jsonb)
  into v_subs
  from public.push_subscriptions s
  where s.user_id = v_partner;

  select c.sealed_bark_url into v_sealed_bark
  from public.user_notification_channels c
  where c.user_id = v_partner and c.enabled = true;

  return jsonb_build_object(
    'partner_id', v_partner,
    'subscriptions', v_subs,
    'sealed_bark_url', v_sealed_bark
  );
end $$;

create or replace function public.prune_partner_push_subscription(
  p_id uuid,
  p_prune_token text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_sub public.push_subscriptions%rowtype;
  v_hash text;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_id is null or p_prune_token is null or char_length(p_prune_token) < 16 then
    raise exception 'INVALID_PRUNE_TOKEN';
  end if;
  select * into v_sub from public.push_subscriptions where id = p_id for update;
  if not found then return; end if;
  if v_sub.user_id <> v_actor and not public.are_linked_partners(v_actor, v_sub.user_id) then
    raise exception 'PARTNER_REQUIRED';
  end if;
  v_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_prune_token, 'UTF8')), 'hex');
  if v_hash <> v_sub.prune_token_hash then
    raise exception 'INVALID_PRUNE_TOKEN';
  end if;
  delete from public.push_subscriptions where id = p_id;
end $$;

-- 5. Include couple mood responses in home extras; only include partner IDs when caller is a linked couple member.
create or replace function public.get_couple_home_extras()
returns jsonb language sql stable security invoker set search_path = public as $$
  with clock as (
    select (now() at time zone 'Asia/Shanghai')::date as today
  ), relationship as (
    select partner_a_id, partner_b_id
    from public.relationship_settings
    where id = true and public.is_couple_member(auth.uid())
  ), members as (
    select auth.uid() as user_id
    union
    select partner_a_id from relationship where partner_a_id is not null
    union
    select partner_b_id from relationship where partner_b_id is not null
  )
  select jsonb_build_object(
    'couple_moods', coalesce((
      select jsonb_agg(to_jsonb(mood_row) order by mood_row.created_at)
      from public.moods mood_row, clock
      where mood_row.user_id in (select user_id from members)
        and mood_row.mood_date = clock.today
    ), '[]'::jsonb),
    'couple_mood_responses', coalesce((
      select jsonb_agg(to_jsonb(resp_row) order by resp_row.created_at)
      from public.mood_responses resp_row
      join public.moods mood_row on mood_row.id = resp_row.mood_id, clock
      where mood_row.user_id in (select user_id from members)
        and mood_row.mood_date = clock.today
    ), '[]'::jsonb),
    'couple_notes', coalesce((
      select jsonb_agg(to_jsonb(note_row) order by note_row.created_at)
      from public.daily_notes note_row, clock
      where note_row.user_id in (select user_id from members)
        and note_row.note_date = clock.today
    ), '[]'::jsonb),
    'couple_checkins', coalesce((
      select jsonb_agg(to_jsonb(checkin_row) order by checkin_row.created_at)
      from public.checkins checkin_row, clock
      where checkin_row.user_id in (select user_id from members)
        and checkin_row.checkin_date = clock.today
    ), '[]'::jsonb),
    'goal_products', coalesce((
      select jsonb_agg(to_jsonb(product_row) order by product_row.price)
      from public.products product_row
      where product_row.status = 'active'
        and product_row.is_hidden = false
        and product_row.stock > 0
    ), '[]'::jsonb),
    'memory_candidates', coalesce((
      select jsonb_agg(to_jsonb(memory_row) order by memory_row.memory_date desc)
      from (
        select * from (
          select photo.id::text, photo.photo_date as memory_date, 'photo'::text as kind,
            coalesce(nullif(photo.caption, ''), '那天留下了一张生活照片') as title,
            photo.caption as body, photo.image_url, photo.user_id
          from public.memory_photos photo, clock
          where photo.user_id in (select user_id from members)
            and photo.deleted_at is null
            and photo.photo_date <= clock.today - 30
          union all
          select note.id::text, note.note_date, 'note', '那天留下的一句话',
            note.content, null::text, note.user_id
          from public.daily_notes note, clock
          where note.user_id in (select user_id from members)
            and note.note_date <= clock.today - 30
          union all
          select mood.id::text, mood.mood_date, 'mood', '那天的心情',
            mood.note, null::text, mood.user_id
          from public.moods mood, clock
          where mood.user_id in (select user_id from members)
            and mood.mood_date <= clock.today - 30
          union all
          select event.id::text, event.event_date, 'event', event.title,
            event.note, null::text, event.created_by
          from public.calendar_events event, clock
          where public.is_couple_member(auth.uid())
            and event.event_date <= clock.today - 30
          union all
          select place.id::text, place.visit_date, 'place', place.title,
            place.description, place.image_url, place.created_by
          from public.places place, clock
          where public.is_couple_member(auth.uid())
            and place.deleted_at is null
            and place.visit_date <= clock.today - 30
        ) candidates
        order by memory_date desc
        limit 240
      ) memory_row
    ), '[]'::jsonb)
  );
$$;

revoke all on function
  public.is_couple_member(uuid),
  public.are_linked_partners(uuid, uuid),
  public.save_report_reaction(uuid, text, text, boolean),
  public.respond_to_mood(uuid, text, integer),
  public.guard_daily_note_reply_columns(),
  public.reply_to_daily_note(uuid, text),
  public.post_couple_note(text, text),
  public.dismiss_couple_note(uuid),
  public.register_push_subscription(text, text, text, text, text, text),
  public.sync_device_push_owner(text, text),
  public.get_partner_push_targets(),
  public.prune_partner_push_subscription(uuid, text)
from public, anon;

grant execute on function
  public.is_couple_member(uuid),
  public.are_linked_partners(uuid, uuid),
  public.save_report_reaction(uuid, text, text, boolean),
  public.respond_to_mood(uuid, text, integer),
  public.reply_to_daily_note(uuid, text),
  public.post_couple_note(text, text),
  public.dismiss_couple_note(uuid),
  public.register_push_subscription(text, text, text, text, text, text),
  public.sync_device_push_owner(text, text),
  public.get_partner_push_targets(),
  public.prune_partner_push_subscription(uuid, text)
to authenticated;

notify pgrst, 'reload schema';
commit;
