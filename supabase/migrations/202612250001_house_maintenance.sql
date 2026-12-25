begin;

-- Require the complete December release. Never silently apply only half the upgrade.
do $$
begin
  if to_regprocedure('public.referenced_life_paths(text[])') is null
     or exists (select 1 from information_schema.columns where table_schema='public'
        and table_name='couple_reports' and column_name in ('latitude','longitude') and is_nullable='NO')
  then raise exception 'Apply 202612240003_audit_fixes first'; end if;
end $$;

-- A storage object may still be referenced by private trash invisible to the caller.
create function public.life_file_unused(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (public.is_admin() or split_part(p_path,'/',1) = auth.uid()::text)
    and not exists (select from public.memory_photos where image_url = p_path)
    and not exists (select from public.places where image_url = p_path)
    and not exists (select from public.wishes where image_url = p_path)
    and not exists (select from public.product_mystery_details where reveal_image_url = p_path)
    and not exists (select from public.order_mystery_details where reveal_image_url = p_path)
$$;

-- A new reference must come from the editor's upload folder. Allow text edits
-- to retain a photo previously supplied by the other person.
create function public.guard_life_image_reference()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.image_url is not distinct from old.image_url then
    return new;
  end if;
  if auth.uid() is not null and new.image_url is not null
     and split_part(new.image_url, '/', 1) <> auth.uid()::text then
    raise exception 'INVALID_LIFE_IMAGE';
  end if;
  return new;
end $$;

create trigger places_guard_image before insert or update of image_url on public.places
  for each row execute function public.guard_life_image_reference();
create trigger wishes_guard_image before insert or update of image_url on public.wishes
  for each row execute function public.guard_life_image_reference();

-- Keep the record's original owner. For admin replacements, including existing
-- photos, allow only the linked recipient and the correct kind of live record.
alter policy life_images_authenticated_read on storage.objects using (
  bucket_id = 'life-images' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select from public.memory_photos p where p.image_url = objects.name
      and p.user_id::text = split_part(objects.name,'/',1) and p.deleted_at is null)
    or exists (select from public.places p where p.image_url = objects.name
      and p.created_by::text = split_part(objects.name,'/',1) and p.deleted_at is null)
    or exists (select from public.wishes w where w.image_url = objects.name
      and w.user_id::text = split_part(objects.name,'/',1))
    or (
      exists (
        select from public.relationship_settings r
        join public.profiles a on a.id = case
          when r.partner_a_id = auth.uid() then r.partner_b_id
          when r.partner_b_id = auth.uid() then r.partner_a_id end
        where r.id and a.role = 'admin' and a.id::text = split_part(objects.name,'/',1)
      ) and (
        (split_part(objects.name,'/',2) = 'places' and exists (
          select from public.places p where p.created_by = auth.uid()
            and p.image_url = objects.name and p.deleted_at is null
        ))
        or (split_part(objects.name,'/',2) = 'wishes' and exists (
          select from public.wishes w where w.user_id = auth.uid() and w.image_url = objects.name
        ))
      )
    )
    or exists (select from public.product_mystery_details d where d.reveal_image_url = objects.name)
    or exists (select from public.order_mystery_details d where d.reveal_image_url = objects.name)
    or (public.is_admin() and created_at < now() - interval '1 day' and public.life_file_unused(name))
  )
);
alter policy life_images_owner_or_admin_update on storage.objects
  using (bucket_id='life-images' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='life-images' and (storage.foldername(name))[1]=auth.uid()::text);
alter policy life_images_owner_or_admin_delete on storage.objects using (
  bucket_id='life-images' and public.life_file_unused(name)
  and ((storage.foldername(name))[1]=auth.uid()::text or
       (public.is_admin() and created_at < now() - interval '1 day'))
);

-- Limit privileged cleanup to expired rows. Never expose the rest of the trash.
create function public.purge_expired_house_trash()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  cutoff timestamptz := now() - interval '30 days';
  photos text[]; places text[]; reports text[]; life text[];
begin
  if public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  with removed as (delete from public.memory_photos where deleted_at < cutoff returning image_url)
    select array(select image_url from removed) into photos;
  with removed as (delete from public.places where deleted_at < cutoff returning image_url)
    select array(select image_url from removed) into places;
  with removed as (delete from public.couple_reports where deleted_at < cutoff returning image_url)
    select array(select image_url from removed) into reports;
  select array(select distinct p from unnest(photos || places) p
    where p is not null and public.life_file_unused(p)) into life;
  return jsonb_build_object('count',cardinality(photos)+cardinality(places)+cardinality(reports),
    'life',life,'reports',reports);
end $$;

-- Use the existing admin RLS permissions. A failed detail write rolls back the product.
create function public.save_house_product(p_id uuid, p_new boolean, p_product jsonb, p_surprise jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v public.products%rowtype;
begin
  if public.is_admin() is not true then raise exception 'ADMIN_REQUIRED'; end if;
  select * into v from jsonb_populate_record(null::public.products, p_product);
  if p_new then
    insert into public.products(id,name,description,price,stock,category,status,product_type,
      mystery_hint,image_url,is_hidden,is_featured)
    values(p_id,v.name,v.description,v.price,v.stock,v.category,v.status,v.product_type,
      v.mystery_hint,v.image_url,v.is_hidden,v.is_featured);
  else
    update public.products set name=v.name, description=v.description, price=v.price,
      stock=v.stock, category=v.category, status=v.status, product_type=v.product_type,
      mystery_hint=v.mystery_hint, image_url=coalesce(v.image_url,image_url),
      is_hidden=v.is_hidden, is_featured=v.is_featured where id=p_id;
    if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
  end if;
  if v.product_type='mystery' then
    insert into public.product_mystery_details(product_id,surprise_title,surprise_content,updated_by)
      values(p_id,p_surprise->>'surprise_title',p_surprise->>'surprise_content',auth.uid())
    on conflict (product_id) do update set surprise_title=excluded.surprise_title,
      surprise_content=excluded.surprise_content,updated_by=excluded.updated_by,updated_at=now();
  else
    delete from public.product_mystery_details where product_id=p_id;
  end if;
end $$;

revoke all on function public.life_file_unused(text),public.purge_expired_house_trash(),
  public.save_house_product(uuid,boolean,jsonb,jsonb) from public,anon;
grant execute on function public.life_file_unused(text),public.purge_expired_house_trash(),
  public.save_house_product(uuid,boolean,jsonb,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
