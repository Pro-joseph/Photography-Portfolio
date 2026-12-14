alter table public.site_appearance
  add column site_logo_path text check (
    site_logo_path is null or site_logo_path like 'site-assets/%'
  ),
  add column site_icon_path text check (
    site_icon_path is null or site_icon_path like 'site-assets/%'
  );
