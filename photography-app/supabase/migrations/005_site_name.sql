alter table public.site_appearance
  add column site_name text not null default 'Aurelle Studio'
  check (char_length(btrim(site_name)) between 2 and 80);
