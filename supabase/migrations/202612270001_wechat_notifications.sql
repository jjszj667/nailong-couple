-- Keep Bark and WeChat preferences independent. No raw OpenIDs are stored.
begin;
alter table public.user_notification_channels
  add column if not exists sealed_wechat_openid text
    check (sealed_wechat_openid is null or char_length(sealed_wechat_openid) between 32 and 512),
  add column if not exists wechat_mode text not null default 'off'
    check (wechat_mode in ('off', 'day', 'all'));

create or replace function public.get_partner_push_targets()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_partner uuid;
  v_subs jsonb;
  v_sealed_bark text;
  v_wechat text;
  v_mode text;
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

  select case when c.enabled then c.sealed_bark_url end,
         case when c.wechat_mode in ('day','all') then c.sealed_wechat_openid end,
         c.wechat_mode
    into v_sealed_bark, v_wechat, v_mode
  from public.user_notification_channels c
  where c.user_id = v_partner;

  return jsonb_build_object(
    'partner_id', v_partner,
    'subscriptions', v_subs,
    'sealed_bark_url', v_sealed_bark,
    'sealed_wechat_openid', v_wechat,
    'wechat_mode', coalesce(v_mode, 'off')
  );
end $$;

revoke all on function public.get_partner_push_targets() from public, anon;
grant execute on function public.get_partner_push_targets() to authenticated;
notify pgrst, 'reload schema';
commit;
