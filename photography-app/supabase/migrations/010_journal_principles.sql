update public.site_appearance
set site_content = jsonb_set(
  jsonb_set(
    site_content,
    '{pages,journal,principles}',
    jsonb_build_array(
      jsonb_build_object(
        'id', 'journalSummer',
        'title', 'Summer in Provence',
        'imagePath', coalesce(journal_summer_path, ''),
        'fallbackImageId', 'journalSummer'
      ),
      jsonb_build_object(
        'id', 'journalUnexpected',
        'title', 'Room for the unexpected',
        'imagePath', coalesce(journal_unexpected_path, ''),
        'fallbackImageId', 'journalUnexpected'
      ),
      jsonb_build_object(
        'id', 'journalOwn',
        'title', 'Photographs that feel like your own',
        'imagePath', coalesce(journal_own_path, ''),
        'fallbackImageId', 'journalOwn'
      )
    ),
    true
  ),
  '{pages,journal,stories}',
  (
    select coalesce(
      jsonb_agg(
        (story - 'imageId') || jsonb_build_object(
          'principleId',
          coalesce(story ->> 'principleId', story ->> 'imageId', 'journalSummer')
        )
        order by ordinal
      ),
      '[]'::jsonb
    )
    from jsonb_array_elements(site_content #> '{pages,journal,stories}')
      with ordinality as journal_stories(story, ordinal)
  ),
  true
),
  journal_summer_path = null,
  journal_unexpected_path = null,
  journal_own_path = null,
  updated_at = now()
where site_content #> '{pages,journal,stories}' is not null
  and site_content #> '{pages,journal,principles}' is null;
