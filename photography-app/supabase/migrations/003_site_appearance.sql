create table public.site_appearance (
  id boolean primary key default true check (id),
  hero_image_path text check (hero_image_path is null or hero_image_path like 'site-assets/%'),
  home_services_image_path text check (
    home_services_image_path is null or home_services_image_path like 'site-assets/%'
  ),
  about_portrait_path text check (
    about_portrait_path is null or about_portrait_path like 'site-assets/%'
  ),
  services_portrait_path text check (
    services_portrait_path is null or services_portrait_path like 'site-assets/%'
  ),
  services_weddings_path text check (
    services_weddings_path is null or services_weddings_path like 'site-assets/%'
  ),
  services_brands_path text check (
    services_brands_path is null or services_brands_path like 'site-assets/%'
  ),
  services_gatherings_path text check (
    services_gatherings_path is null or services_gatherings_path like 'site-assets/%'
  ),
  services_objects_path text check (
    services_objects_path is null or services_objects_path like 'site-assets/%'
  ),
  services_travel_path text check (
    services_travel_path is null or services_travel_path like 'site-assets/%'
  ),
  journal_summer_path text check (
    journal_summer_path is null or journal_summer_path like 'site-assets/%'
  ),
  journal_unexpected_path text check (
    journal_unexpected_path is null or journal_unexpected_path like 'site-assets/%'
  ),
  journal_own_path text check (
    journal_own_path is null or journal_own_path like 'site-assets/%'
  ),
  page_color text not null default '#0c0c0b' check (page_color ~ '^#[0-9A-Fa-f]{6}$'),
  surface_color text not null default '#131311' check (surface_color ~ '^#[0-9A-Fa-f]{6}$'),
  text_color text not null default '#eee9df' check (text_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color text not null default '#c1a477' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  updated_at timestamptz not null default now()
);

insert into public.site_appearance (id)
values (true);

alter table public.site_appearance enable row level security;

create policy "Public can read site appearance"
  on public.site_appearance for select to anon, authenticated
  using (true);

create policy "Studio admins can update site appearance"
  on public.site_appearance for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

grant select on public.site_appearance to anon, authenticated;
grant update on public.site_appearance to authenticated;

create policy "Public can view site appearance images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'portfolio-public' and name like 'site-assets/%');
