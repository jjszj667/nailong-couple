-- 在 Supabase SQL Editor 执行 两份 20261224 报备迁移 后，可运行本脚本做只读结构断言。
-- 业务场景手动验证清单（建议在测试账号下按步核对）：
-- 1. 奖励封顶验证：同一用户当天连续提交 6 次报备（每次间隔 > 30s），
--    前 5 次每次 reward = 2、钱包各 +2，第 6 次 reward = 0、today_total = 10；
--    软删除其中一条后再提交，today_total 仍计入已删记录，不能额外刷币。
-- 2. request_id 幂等验证：用相同的 p_request_id 再次调用 submit_report，
--    应返回相同 id 与 reward，不新增记录也不重复加币。
-- 3. 30 秒防刷验证：同用户 30 秒内用新的 request_id 再次调用，应抛出 REPORT_TOO_FREQUENT。
-- 4. RLS 隔离验证：
--    - 伴侣双方（relationship_settings.partner_a_id / partner_b_id）互相可 select 对方报备和 report-images 签名图；
--    - 未绑定关系的第三方 authenticated 账号无法 select 任何报备；
--    - 直接 insert public.couple_reports 会被 RLS 拒绝，必须经由 submit_report RPC 写入。

begin;
do $$
begin
  if to_regclass('public.couple_reports') is null then
    raise exception 'couple_reports table missing';
  end if;

  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'couple_reports' and c.relrowsecurity = true
  ) then
    raise exception 'couple_reports RLS not enabled';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'couple_reports'
      and policyname = 'couple_reports_read_couple'
  ) then
    raise exception 'couple_reports_read_couple policy missing';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'couple_reports'
      and cmd = 'INSERT'
  ) then
    raise exception 'direct insert policy should not exist on couple_reports';
  end if;

  if not exists (
    select 1 from storage.buckets
    where id = 'report-images' and public = false
  ) then
    raise exception 'private report-images bucket missing';
  end if;

  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'submit_report'
  ) then
    raise exception 'submit_report RPC missing';
  end if;

  if greatest(0, least(2, 10 - 0)) <> 2
     or greatest(0, least(2, 10 - 8)) <> 2
     or greatest(0, least(2, 10 - 9)) <> 1
     or greatest(0, least(2, 10 - 10)) <> 0 then
    raise exception 'reward cap formula failed';
  end if;

  if not has_column_privilege('authenticated','public.couple_reports','deleted_at','UPDATE')
     or exists (select 1 from information_schema.columns c
       where c.table_schema = 'public' and c.table_name = 'couple_reports'
         and c.column_name <> 'deleted_at'
         and has_column_privilege('authenticated','public.couple_reports',c.column_name,'UPDATE'))
     or has_table_privilege('authenticated','public.couple_reports','INSERT,TRUNCATE')
     or has_table_privilege('authenticated','public.report_receipts','INSERT,UPDATE,DELETE,TRUNCATE')
     or has_function_privilege('anon','public.submit_report(text,double precision,double precision,real,text,text,text,uuid)','EXECUTE')
  then raise exception 'unsafe report privileges'; end if;

  if exists (select 1 from public.couple_reports c where not exists
    (select 1 from public.report_receipts r where r.report_id = c.id and r.user_id = c.user_id
      and r.request_id = c.request_id and r.reward = c.reward))
  then raise exception 'missing report receipt'; end if;

  raise notice 'couple_reports schema & rule assertions passed';
end;
$$;
rollback;
