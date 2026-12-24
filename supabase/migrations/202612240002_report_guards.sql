-- Keep only the receipt, not a deleted photo, location, note or tag.
begin;
lock table public.couple_reports in share row exclusive mode;
revoke all on public.couple_reports from public, anon, authenticated;
grant select, delete, update (deleted_at) on public.couple_reports to authenticated;

create table if not exists public.report_receipts (
  request_id uuid primary key,
  report_id uuid not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null,
  report_date date not null,
  reward integer not null check (reward between 0 and 2)
);
create index if not exists report_receipts_user_time on public.report_receipts(user_id, created_at desc);
create index if not exists report_receipts_user_day on public.report_receipts(user_id, report_date);
alter table public.report_receipts enable row level security;
revoke all on public.report_receipts from public, anon, authenticated;
grant select on public.report_receipts to authenticated;
drop policy if exists receipt_owner on public.report_receipts;
create policy receipt_owner on public.report_receipts for select to authenticated using (user_id = auth.uid());
insert into public.report_receipts(request_id, report_id, user_id, created_at, report_date, reward)
select request_id, id, user_id, created_at, report_date, reward from public.couple_reports
on conflict (request_id) do nothing;

-- Only an approved pair may send. Partners see published photos only.
alter policy couple_reports_read_couple on public.couple_reports using (
  user_id = auth.uid() or (
    (deleted_at is null or (public.is_admin() and deleted_at < now() - interval '30 days'))
    and exists (select 1 from public.relationship_settings r where r.id and
      ((r.partner_a_id = auth.uid() and r.partner_b_id = couple_reports.user_id)
       or (r.partner_b_id = auth.uid() and r.partner_a_id = couple_reports.user_id)))
  )
);
alter policy couple_reports_delete_own_or_admin on public.couple_reports using (
  deleted_at is not null and
  (user_id = auth.uid() or (public.is_admin() and deleted_at < now() - interval '30 days'))
);
alter policy report_images_owner_upload on storage.objects with check (
  bucket_id = 'report-images' and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.relationship_settings r where r.id
    and r.partner_a_id is not null and r.partner_b_id is not null
    and auth.uid() in (r.partner_a_id, r.partner_b_id))
);
create index if not exists couple_reports_image_path on public.couple_reports(image_url);
-- Distinguish a genuine orphan from a partner's private trash hidden by RLS.
create or replace function public.report_orphan_for_admin(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() and not exists (
    select 1 from public.couple_reports where image_url = object_name
  ) and exists (
    select 1 from public.relationship_settings r where r.id
    and auth.uid() in (r.partner_a_id, r.partner_b_id)
    and split_part(object_name, '/', 1) in (r.partner_a_id::text, r.partner_b_id::text)
  );
$$;
revoke all on function public.report_orphan_for_admin(text) from public, anon;
grant execute on function public.report_orphan_for_admin(text) to authenticated;

alter policy report_images_couple_read on storage.objects using (
  bucket_id = 'report-images' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.couple_reports c where c.image_url = objects.name and c.deleted_at is null)
    or (created_at < now() - interval '1 day' and public.report_orphan_for_admin(name))
  )
);
alter policy report_images_owner_or_admin_delete on storage.objects using (
  bucket_id = 'report-images' and (
    ((storage.foldername(name))[1] = auth.uid()::text
      and not exists (select 1 from public.couple_reports c where c.image_url = objects.name))
    or (created_at < now() - interval '1 day' and public.report_orphan_for_admin(name))
  )
);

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

  earned := greatest(0, least(2, 10 - total));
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
revoke all on function public.submit_report(text,double precision,double precision,real,text,text,text,uuid) from public, anon;
grant execute on function public.submit_report(text,double precision,double precision,real,text,text,text,uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
