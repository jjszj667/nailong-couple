-- 情侣报备功能：报备记录表、私有照片存储桶、RLS 策略、每日奖励 RPC 与 Realtime 订阅。
begin;

create table if not exists public.couple_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  image_url text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_m real,
  address text check (address is null or char_length(address) <= 200),
  note text check (note is null or char_length(note) <= 140),
  tag text check (tag in ('eating', 'home', 'work', 'outside', 'commute', 'sleep', 'other')),
  request_id uuid not null unique,
  reward integer not null default 0,
  report_date date not null default (now() at time zone 'Asia/Shanghai')::date,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists couple_reports_active_date_idx
  on public.couple_reports (report_date desc, created_at desc)
  where deleted_at is null;

create index if not exists couple_reports_user_date_idx
  on public.couple_reports (user_id, report_date);

alter table public.couple_reports enable row level security;

-- 情侣双方可互相查看报备；不开放直接 insert，统一通过 submit_report RPC 写入。
drop policy if exists "couple_reports_read_couple" on public.couple_reports;
create policy "couple_reports_read_couple" on public.couple_reports
for select to authenticated using (
  user_id = auth.uid()
  or exists (
    select 1 from public.relationship_settings relationship
    where relationship.id = true
      and (
        (relationship.partner_a_id = auth.uid() and relationship.partner_b_id = couple_reports.user_id)
        or
        (relationship.partner_b_id = auth.uid() and relationship.partner_a_id = couple_reports.user_id)
      )
  )
);

drop policy if exists "couple_reports_update_own" on public.couple_reports;
create policy "couple_reports_update_own" on public.couple_reports
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "couple_reports_delete_own_or_admin" on public.couple_reports;
create policy "couple_reports_delete_own_or_admin" on public.couple_reports
for delete to authenticated
using (user_id = auth.uid() or public.is_admin());

-- 私有报备照片存储桶（最大 5MB，仅允许 JPG/PNG/WebP）。
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('report-images', 'report-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "report_images_owner_upload" on storage.objects;
create policy "report_images_owner_upload" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'report-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "report_images_couple_read" on storage.objects;
create policy "report_images_couple_read" on storage.objects
for select to authenticated
using (
  bucket_id = 'report-images'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (
      select 1 from public.relationship_settings relationship
      where relationship.id = true
        and (
          (relationship.partner_a_id = auth.uid() and (storage.foldername(name))[1] = relationship.partner_b_id::text)
          or
          (relationship.partner_b_id = auth.uid() and (storage.foldername(name))[1] = relationship.partner_a_id::text)
        )
    )
  )
);

drop policy if exists "report_images_owner_or_admin_delete" on storage.objects;
create policy "report_images_owner_or_admin_delete" on storage.objects
for delete to authenticated
using (
  bucket_id = 'report-images'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
);

-- 提交情侣报备：校验身份、路径与 30 秒频控，幂等处理 request_id，按上海自然日发放最多 10 金币。
create or replace function public.submit_report(
  p_image_url text,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy real,
  p_address text,
  p_note text,
  p_tag text,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Shanghai')::date;
  v_existing_id uuid;
  v_existing_user uuid;
  v_existing_reward integer;
  v_last_created_at timestamptz;
  v_sum integer := 0;
  v_reward integer := 0;
  v_id uuid;
  v_tag text;
  v_address text;
  v_note text;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if p_image_url is null or split_part(p_image_url, '/', 1) <> v_user::text then
    raise exception 'INVALID_IMAGE_PATH';
  end if;

  if p_request_id is null then
    raise exception 'INVALID_REQUEST_ID';
  end if;

  -- 同用户串行加锁，防止并发请求绕过 30 秒频控或每日 10 金币上限。
  perform pg_advisory_xact_lock(hashtext('submit_report:' || v_user::text));

  -- 幂等：同一个 request_id 重复提交直接返回原结果。
  select id, user_id, reward
    into v_existing_id, v_existing_user, v_existing_reward
  from public.couple_reports
  where request_id = p_request_id;

  if found then
    if v_existing_user <> v_user then
      raise exception 'INVALID_REQUEST_ID';
    end if;
    select coalesce(sum(reward), 0)::integer
      into v_sum
    from public.couple_reports
    where user_id = v_user
      and report_date = v_today;
    return jsonb_build_object(
      'id', v_existing_id,
      'reward', v_existing_reward,
      'today_total', v_sum
    );
  end if;

  -- 30 秒内防刷检查（包含已软删除记录）。
  select created_at
    into v_last_created_at
  from public.couple_reports
  where user_id = v_user
  order by created_at desc
  limit 1;

  if found and now() - v_last_created_at < interval '30 seconds' then
    raise exception 'REPORT_TOO_FREQUENT';
  end if;

  -- 计算今日已得奖励（含已软删除记录，防止删除重发刷币）。
  select coalesce(sum(reward), 0)::integer
    into v_sum
  from public.couple_reports
  where user_id = v_user
    and report_date = v_today;

  v_reward := greatest(0, least(2, 10 - v_sum));
  v_tag := coalesce(nullif(trim(p_tag), ''), 'other');
  v_address := nullif(left(trim(coalesce(p_address, '')), 200), '');
  v_note := nullif(left(trim(coalesce(p_note, '')), 140), '');

  insert into public.couple_reports (
    user_id, image_url, latitude, longitude, accuracy_m,
    address, note, tag, request_id, reward, report_date
  ) values (
    v_user, p_image_url, p_latitude, p_longitude, p_accuracy,
    v_address, v_note, v_tag, p_request_id, v_reward, v_today
  )
  returning id into v_id;

  if v_reward > 0 then
    perform public.perform_wallet_change(
      v_user,
      v_reward,
      0,
      'income'::public.wallet_direction,
      'report_reward',
      '情侣报备奖励'
    );
  end if;

  return jsonb_build_object(
    'id', v_id,
    'reward', v_reward,
    'today_total', v_sum + v_reward
  );
end;
$$;

revoke all on function public.submit_report(text, double precision, double precision, real, text, text, text, uuid) from public;
grant execute on function public.submit_report(text, double precision, double precision, real, text, text, text, uuid) to authenticated;

-- 开启 Realtime 推送，便于对方报备时实时弹窗提醒。
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'couple_reports'
     ) then
    execute 'alter publication supabase_realtime add table public.couple_reports';
  end if;
end
$$;

commit;
