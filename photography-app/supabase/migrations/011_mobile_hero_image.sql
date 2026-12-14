alter table public.site_appearance
  add column hero_mobile_image_path text check (
    hero_mobile_image_path is null or hero_mobile_image_path like 'site-assets/%'
  );

create or replace function public.set_site_image_crop(
  p_image_id text,
  p_x integer,
  p_y integer
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Studio admin access is required.' using errcode = '42501';
  end if;

  if p_image_id not in (
    'homeHero',
    'homeHeroMobile',
    'homeServices',
    'aboutPortrait',
    'servicePortraits',
    'serviceWeddings',
    'serviceBrands',
    'serviceGatherings',
    'serviceObjects',
    'serviceTravel',
    'journalSummer',
    'journalUnexpected',
    'journalOwn'
  ) or p_x is null or p_x not between 0 and 100 or p_y is null or p_y not between 0 and 100 then
    raise exception 'Choose a valid image and crop position.' using errcode = '22023';
  end if;

  update public.site_appearance
  set image_crops = jsonb_set(
        coalesce(image_crops, '{}'::jsonb),
        array[p_image_id],
        jsonb_build_object('x', p_x, 'y', p_y),
        true
      ),
      updated_at = now()
  where id = true;

  if not found then
    raise exception 'Site appearance settings are not initialized.' using errcode = 'P0002';
  end if;

  return jsonb_build_object('x', p_x, 'y', p_y);
end;
$$;

revoke all on function public.set_site_image_crop(text, integer, integer) from public;
grant execute on function public.set_site_image_crop(text, integer, integer) to authenticated;
