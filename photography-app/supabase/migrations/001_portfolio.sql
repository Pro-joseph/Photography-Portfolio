create extension if not exists pgcrypto;

create table if not exists public.galleries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 2 and 100),
  category text not null check (
    category in (
      'Portrait',
      'Fashion',
      'Wedding',
      'Event',
      'Commercial',
      'Product',
      'Lifestyle',
      'Travel & landscape'
    )
  ),
  location text not null default '',
  shot_at date,
  description text not null default '',
  cover_image text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  image_url text not null,
  public_path text not null unique,
  original_path text not null unique,
  alt_text text not null check (char_length(alt_text) between 3 and 300),
  caption text check (caption is null or char_length(caption) <= 300),
  position integer not null check (position >= 0),
  created_at timestamptz not null default now()
);

create index if not exists galleries_published_created_idx
  on public.galleries (published, created_at desc);
create index if not exists gallery_images_gallery_position_idx
  on public.gallery_images (gallery_id, position);

alter table public.galleries enable row level security;
alter table public.gallery_images enable row level security;

create policy "Public can read published galleries"
  on public.galleries for select
  using (published = true);

create policy "Studio admins can manage galleries"
  on public.galleries for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Public can read images in published galleries"
  on public.gallery_images for select
  using (
    exists (
      select 1
      from public.galleries
      where galleries.id = gallery_images.gallery_id
        and galleries.published = true
    )
  );

create policy "Studio admins can manage gallery images"
  on public.gallery_images for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.reorder_gallery_images(p_gallery_id uuid, p_image_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then
    raise exception 'Studio admin access is required' using errcode = '42501';
  end if;

  if cardinality(p_image_ids) <> (
    select count(*) from public.gallery_images where gallery_id = p_gallery_id
  ) or cardinality(p_image_ids) <> (
    select count(distinct requested.image_id)
    from unnest(p_image_ids) as requested(image_id)
  ) or exists (
    select 1
    from unnest(p_image_ids) as requested(image_id)
    left join public.gallery_images image
      on image.id = requested.image_id and image.gallery_id = p_gallery_id
    where image.id is null
  ) then
    raise exception 'Image order does not match the selected gallery' using errcode = '22023';
  end if;

  update public.gallery_images as image
  set position = ordered.position - 1
  from unnest(p_image_ids) with ordinality as ordered(id, position)
  where image.id = ordered.id and image.gallery_id = p_gallery_id;
end;
$$;

revoke all on function public.reorder_gallery_images(uuid, uuid[]) from public;
grant execute on function public.reorder_gallery_images(uuid, uuid[]) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('portfolio-public', 'portfolio-public', true, 12582912, array['image/webp']),
  ('portfolio-originals', 'portfolio-originals', false, 12582912, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can view optimized portfolio images"
  on storage.objects for select
  using (bucket_id = 'portfolio-public');

create policy "Studio admins can manage portfolio images"
  on storage.objects for all to authenticated
  using (
    bucket_id in ('portfolio-public', 'portfolio-originals')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    bucket_id in ('portfolio-public', 'portfolio-originals')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
