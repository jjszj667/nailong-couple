begin;

create policy checkin_images_owner_delete_unused on storage.objects
for delete to authenticated using (
  bucket_id = 'checkin-images'
  and (storage.foldername(name))[1] = auth.uid()::text
  and not exists (select 1 from public.checkins c where c.image_url = objects.name)
);

-- Return only matches among supplied names, including references hidden by trash RLS.
create or replace function public.referenced_life_paths(paths text[])
returns text[] language plpgsql stable security definer set search_path = '' as $$
begin
  if public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  return array(
    select image_url from public.memory_photos where image_url = any(paths)
    union select image_url from public.places where image_url = any(paths)
    union select image_url from public.wishes where image_url = any(paths)
    union select reveal_image_url from public.product_mystery_details where reveal_image_url = any(paths)
    union select reveal_image_url from public.order_mystery_details where reveal_image_url = any(paths)
  );
end;
$$;
revoke all on function public.referenced_life_paths(text[]) from public, anon;
grant execute on function public.referenced_life_paths(text[]) to authenticated;

alter policy memory_photos_read_couple on public.memory_photos using (
  user_id = auth.uid() or (deleted_at is null and exists (
    select 1 from public.relationship_settings r where r.id and (
      (r.partner_a_id = auth.uid() and r.partner_b_id = memory_photos.user_id)
      or (r.partner_b_id = auth.uid() and r.partner_a_id = memory_photos.user_id)
    )
  ))
);

alter policy places_authenticated_read on public.places using (
  created_by = auth.uid() or (deleted_at is null and exists (
    select 1 from public.relationship_settings r where r.id and (
      (r.partner_a_id = auth.uid() and r.partner_b_id = places.created_by)
      or (r.partner_b_id = auth.uid() and r.partner_a_id = places.created_by)
    )
  ))
);

create or replace function public.get_couple_home_extras()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with clock as (
    select (now() at time zone 'Asia/Shanghai')::date as today
  ), relationship as (
    select partner_a_id, partner_b_id
    from public.relationship_settings
    where id = true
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
          where event.event_date <= clock.today - 30
          union all
          select place.id::text, place.visit_date, 'place', place.title,
            place.description, place.image_url, place.created_by
          from public.places place, clock
          where place.deleted_at is null
            and place.visit_date <= clock.today - 30
        ) candidates
        order by memory_date desc
        limit 240
      ) memory_row
    ), '[]'::jsonb)
  );
$$;

alter table public.couple_reports
  alter column latitude drop not null,
  alter column longitude drop not null;

create or replace function public.submit_report(
  p_image_url text, p_latitude double precision, p_longitude double precision,
  p_accuracy real, p_address text, p_note text, p_tag text, p_request_id uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  stamp timestamptz;
  today date;
  previous public.report_receipts%rowtype;
  total integer;
  earned integer;
  new_id uuid;
begin
  if u is null then raise exception 'AUTH_REQUIRED'; end if;
  if not exists (select 1 from public.relationship_settings r where r.id
    and r.partner_a_id is not null and r.partner_b_id is not null
    and u in (r.partner_a_id, r.partner_b_id))
  then raise exception 'REPORT_PAIR_REQUIRED'; end if;
  if p_request_id is null then raise exception 'INVALID_REQUEST_ID'; end if;

  perform pg_advisory_xact_lock(hashtext('submit_report:' || u::text));
  stamp := clock_timestamp();
  today := (stamp at time zone 'Asia/Shanghai')::date;
  select coalesce(sum(reward), 0) into total from public.report_receipts
    where user_id = u and report_date = today;
  select * into previous from public.report_receipts where request_id = p_request_id;
  if found then
    if previous.user_id <> u then raise exception 'INVALID_REQUEST_ID'; end if;
    return jsonb_build_object('id', previous.report_id, 'reward', previous.reward,
      'today_total', total, 'replayed', true);
  end if;
  if exists (select 1 from public.report_receipts where user_id = u
    and created_at > stamp - interval '30 seconds')
  then raise exception 'REPORT_TOO_FREQUENT'; end if;
  if p_image_url is null or split_part(p_image_url, '/', 1) <> u::text
    or not exists (select 1 from storage.objects where bucket_id = 'report-images' and name = p_image_url)
    or exists (select 1 from public.couple_reports where image_url = p_image_url)
  then raise exception 'INVALID_IMAGE_PATH'; end if;

  if exists (select 1 from public.profiles where id = u and role = 'admin') then
    earned := 0;
  else
    earned := greatest(0, least(2, 10 - total));
  end if;
  insert into public.couple_reports (user_id, image_url, latitude, longitude, accuracy_m,
    address, note, tag, request_id, reward, report_date, created_at)
  values (u, p_image_url, p_latitude, p_longitude, p_accuracy,
    nullif(left(trim(p_address), 200), ''), nullif(left(trim(p_note), 140), ''),
    coalesce(nullif(trim(p_tag), ''), 'other'), p_request_id, earned, today, stamp)
  returning id into new_id;
  insert into public.report_receipts(request_id, report_id, user_id, created_at, report_date, reward)
  values (p_request_id, new_id, u, stamp, today, earned);
  if earned > 0 then
    perform public.perform_wallet_change(u, earned, 0, 'income'::public.wallet_direction,
      'report_reward', '情侣报备奖励');
  end if;
  return jsonb_build_object('id', new_id, 'reward', earned, 'today_total', total + earned, 'replayed', false);
end;
$$;

create or replace function public.submit_checkin(
  p_type public.checkin_type, p_image_url text, p_request_id uuid,
  p_checkin_kind text, p_checkin_date date
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Shanghai')::date;
  v_time time := (now() at time zone 'Asia/Shanghai')::time;
  v_target date := coalesce(p_checkin_date, (now() at time zone 'Asia/Shanghai')::date);
  v_checkin_id uuid;
  v_meal_reward integer;
  v_normal_reward integer;
  v_makeup_count integer;
  v_normal_count integer;
  v_daily_reward integer;
  v_streak_reward integer;
  v_streak integer := 0;
  v_day date;
  v_complete boolean;
  v_total integer := 0;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if not exists(select 1 from public.profiles where id = v_user and role <> 'admin') then
    raise exception 'ADMIN_CHECKIN_DISABLED';
  end if;
  if p_checkin_kind not in ('normal', 'makeup') or p_checkin_kind is null then
    raise exception 'INVALID_CHECKIN_KIND';
  end if;
  if v_target > v_today or v_target < (select (created_at at time zone 'Asia/Shanghai')::date
      from public.profiles where id = v_user) then raise exception 'INVALID_CHECKIN_DATE'; end if;
  if p_checkin_kind = 'normal' then
    if v_target <> v_today then raise exception 'NORMAL_CHECKIN_TODAY_ONLY'; end if;
    if p_type = 'lunch' and not (v_time >= time '11:00' and v_time < time '14:00') then
      raise exception 'CHECKIN_WINDOW_CLOSED_LUNCH'; end if;
    if p_type = 'dinner' and not (v_time >= time '16:00' and v_time < time '22:00') then
      raise exception 'CHECKIN_WINDOW_CLOSED_DINNER'; end if;
  elsif v_target = v_today then
    if p_type = 'lunch' and v_time < time '14:00' then raise exception 'CHECKIN_NOT_STARTED_LUNCH'; end if;
    if p_type = 'dinner' and v_time < time '22:00' then raise exception 'CHECKIN_NOT_STARTED_DINNER'; end if;
  end if;
  if p_image_url is null or p_image_url = '' or split_part(p_image_url, '/', 1) <> v_user::text then
    raise exception 'INVALID_IMAGE_PATH'; end if;

  -- Catch up prior days before awarding today's coins, even for direct RPC callers.
  perform public.settle_checkin_days_for_user(v_user);

  -- Serialize reward-order decisions and wallet mutations for one user.
  perform 1 from public.wallet_balances where user_id = v_user for update;
  if not found then raise exception 'WALLET_NOT_FOUND'; end if;
  select value into v_normal_reward from public.system_settings
    where key = case p_type when 'lunch' then 'lunch_reward' else 'dinner_reward' end;
  if v_normal_reward is null then raise exception 'REWARD_RULE_MISSING'; end if;
  if p_checkin_kind = 'makeup' then
    select count(*) into v_makeup_count from public.checkins
      where user_id = v_user and checkin_date = v_target and checkin_kind = 'makeup';
    v_meal_reward := public.makeup_reward(v_normal_reward, v_makeup_count);
  else
    v_meal_reward := v_normal_reward;
  end if;

  begin
    insert into public.checkins
      (user_id, type, checkin_date, image_url, reward_amount, request_id, checkin_kind)
    values (v_user, p_type, v_target, p_image_url, v_meal_reward, p_request_id, p_checkin_kind)
    returning id into v_checkin_id;
  exception when unique_violation then
    select id, reward_amount into v_checkin_id, v_meal_reward from public.checkins
      where user_id = v_user and request_id = p_request_id;
    if v_checkin_id is not null then
      select v_meal_reward + coalesce(sum(amount), 0) into v_total
        from public.reward_claims where user_id = v_user and checkin_id = v_checkin_id
          and reward_type in ('daily_complete', 'streak_7', 'streak_30');
      return jsonb_build_object('checkin_id', v_checkin_id, 'reward', v_total,
        'meal_reward', v_meal_reward, 'idempotent', true);
    end if;
    raise exception 'ALREADY_CHECKED_IN';
  end;

  if p_checkin_kind = 'normal' then
    update public.checkin_settlement_state
      set consecutive_missed = 0 where user_id = v_user;
  end if;

  if v_meal_reward > 0 then
    perform public.perform_wallet_change(v_user, v_meal_reward, 0, 'income',
      case when p_checkin_kind = 'makeup' then 'checkin_makeup_reward' else 'checkin_reward' end,
      case when p_checkin_kind = 'makeup' then '补签奖励（当天首次补签）' else '准时签到奖励' end,
      null, v_checkin_id, v_user, null);
    v_total := v_meal_reward;
  end if;

  -- Preserve the existing full-day bonus only when both meals were on time.
  if p_checkin_kind = 'normal' then
    select count(*) into v_normal_count from public.checkins
      where user_id = v_user and checkin_date = v_target and checkin_kind = 'normal';
    if v_normal_count = 2 then
      select value into v_daily_reward from public.system_settings where key = 'daily_complete_reward';
      if v_daily_reward is null then raise exception 'REWARD_RULE_MISSING'; end if;
      insert into public.reward_claims(user_id, reward_type, reward_date, checkin_id, amount)
      values (v_user, 'daily_complete', v_target, v_checkin_id, v_daily_reward)
      on conflict do nothing;
      if found and v_daily_reward > 0 then
        perform public.perform_wallet_change(v_user, v_daily_reward, 0, 'income',
          'daily_complete_reward', '今日两个时段均准时签到', null, v_checkin_id, v_user, null);
        v_total := v_total + v_daily_reward;
      end if;
      -- Preserve the existing 7/30-day reward for two on-time meals.
      v_day := v_target;
      loop
        select count(*) = 2 into v_complete from public.checkins
          where user_id = v_user and checkin_date = v_day and checkin_kind = 'normal';
        exit when not v_complete;
        v_streak := v_streak + 1;
        v_day := v_day - 1;
      end loop;
      if v_streak in (7, 30) then
        select value into v_streak_reward from public.system_settings
          where key = case when v_streak = 7 then 'streak_7_reward' else 'streak_30_reward' end;
        if v_streak_reward is null then raise exception 'REWARD_RULE_MISSING'; end if;
        insert into public.reward_claims(user_id, reward_type, reward_date, checkin_id, amount)
        values (v_user, case when v_streak = 7 then 'streak_7' else 'streak_30' end,
          v_target, v_checkin_id, v_streak_reward) on conflict do nothing;
        if found and v_streak_reward > 0 then
          perform public.perform_wallet_change(v_user, v_streak_reward, 0, 'income',
            'streak_reward', '连续 ' || v_streak || ' 天两餐准时签到',
            null, v_checkin_id, v_user, null);
          v_total := v_total + v_streak_reward;
        end if;
      end if;
    end if;
  end if;
  return jsonb_build_object('checkin_id', v_checkin_id, 'reward', v_total,
    'meal_reward', v_meal_reward, 'checkin_kind', p_checkin_kind, 'idempotent', false);
end;
$$;

commit;
