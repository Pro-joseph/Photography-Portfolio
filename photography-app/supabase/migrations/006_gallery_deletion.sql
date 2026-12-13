create or replace function public.delete_gallery(p_gallery_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Studio admin access is required' using errcode = '42501';
  end if;

  perform 1
    from public.galleries
    where id = p_gallery_id
    for update;

  if not found then
    return false;
  end if;

  insert into public.storage_cleanup_jobs (bucket_id, path)
  select 'portfolio-public', image.public_path
    from public.gallery_images as image
    where image.gallery_id = p_gallery_id
  union
  select 'portfolio-originals', image.original_path
    from public.gallery_images as image
    where image.gallery_id = p_gallery_id
  on conflict (bucket_id, path) do nothing;

  delete from public.galleries
    where id = p_gallery_id;

  return true;
end;
$$;

revoke all on function public.delete_gallery(uuid) from public;
grant execute on function public.delete_gallery(uuid) to authenticated;
