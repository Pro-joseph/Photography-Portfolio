alter table public.galleries
  add column layout_variant text not null default 'editorial-masonry'
    check (
      layout_variant in (
        'editorial-masonry',
        'asymmetric-grid',
        'full-width-feature',
        'two-column',
        'portrait-focused'
      )
    ),
  add column featured boolean not null default false,
  add column featured_position integer not null default 0 check (featured_position >= 0);

alter table public.gallery_images
  add column upload_request_id uuid unique;

create index galleries_featured_position_idx
  on public.galleries (featured_position, created_at desc)
  where featured = true;

create table public.storage_cleanup_jobs (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null check (bucket_id in ('portfolio-public', 'portfolio-originals')),
  path text not null,
  created_at timestamptz not null default now(),
  unique (bucket_id, path)
);

alter table public.storage_cleanup_jobs enable row level security;

create policy "Studio admins can manage storage cleanup jobs"
  on public.storage_cleanup_jobs for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Public can view optimized portfolio images" on storage.objects;

create policy "Public can view optimized images in published galleries"
  on storage.objects for select
  using (
    bucket_id = 'portfolio-public'
    and exists (
      select 1
      from public.galleries as gallery
      where gallery.id::text = (storage.foldername(name))[1]
        and gallery.published = true
    )
  );

create or replace function public.delete_gallery_image(p_gallery_id uuid, p_image_id uuid)
returns table(public_path text, original_path text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_public_path text;
  v_original_path text;
  v_image_url text;
  v_cover_image text;
  v_next_cover text;
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Studio admin access is required' using errcode = '42501';
  end if;

  select image.public_path, image.original_path, image.image_url
    into v_public_path, v_original_path, v_image_url
    from public.gallery_images as image
    where image.id = p_image_id and image.gallery_id = p_gallery_id
    for update;

  if not found then
    return;
  end if;

  select gallery.cover_image
    into v_cover_image
    from public.galleries as gallery
    where gallery.id = p_gallery_id
    for update;

  insert into public.storage_cleanup_jobs (bucket_id, path)
  values
    ('portfolio-public', v_public_path),
    ('portfolio-originals', v_original_path)
  on conflict (bucket_id, path) do nothing;

  delete from public.gallery_images as image
    where image.id = p_image_id and image.gallery_id = p_gallery_id;

  if v_cover_image = v_image_url then
    select image.image_url
      into v_next_cover
      from public.gallery_images as image
      where image.gallery_id = p_gallery_id
      order by image.position, image.id
      limit 1;

    update public.galleries as gallery
      set cover_image = v_next_cover
      where gallery.id = p_gallery_id;
  end if;

  return query select v_public_path, v_original_path;
end;
$$;

revoke all on function public.delete_gallery_image(uuid, uuid) from public;
grant execute on function public.delete_gallery_image(uuid, uuid) to authenticated;

create or replace function public.replace_gallery_image(
  p_gallery_id uuid,
  p_image_id uuid,
  p_image_url text,
  p_public_path text,
  p_original_path text,
  p_alt_text text,
  p_caption text,
  p_upload_request_id uuid
)
returns table(public_path text, original_path text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_public_path text;
  v_original_path text;
  v_image_url text;
  v_cover_image text;
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Studio admin access is required' using errcode = '42501';
  end if;

  select image.public_path, image.original_path, image.image_url
    into v_public_path, v_original_path, v_image_url
    from public.gallery_images as image
    where image.id = p_image_id and image.gallery_id = p_gallery_id
    for update;

  if not found then
    raise exception 'Photograph not found in this gallery' using errcode = '22023';
  end if;

  select gallery.cover_image
    into v_cover_image
    from public.galleries as gallery
    where gallery.id = p_gallery_id
    for update;

  insert into public.storage_cleanup_jobs (bucket_id, path)
  values
    ('portfolio-public', v_public_path),
    ('portfolio-originals', v_original_path)
  on conflict (bucket_id, path) do nothing;

  update public.gallery_images as image
    set image_url = p_image_url,
        public_path = p_public_path,
        original_path = p_original_path,
        alt_text = p_alt_text,
        caption = p_caption,
        upload_request_id = p_upload_request_id
    where image.id = p_image_id and image.gallery_id = p_gallery_id;

  if v_cover_image = v_image_url then
    update public.galleries as gallery
      set cover_image = p_image_url
      where gallery.id = p_gallery_id;
  end if;

  return query select v_public_path, v_original_path;
end;
$$;

revoke all on function public.replace_gallery_image(uuid, uuid, text, text, text, text, text, uuid)
  from public;
grant execute on function public.replace_gallery_image(uuid, uuid, text, text, text, text, text, uuid)
  to authenticated;
