alter table public.site_appearance
  add column site_content jsonb not null default '{}'::jsonb
  check (jsonb_typeof(site_content) = 'object');
