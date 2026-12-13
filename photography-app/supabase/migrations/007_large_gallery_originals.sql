do $$
begin
  update storage.buckets
  set file_size_limit = 104857600
  where id = 'portfolio-originals';

  if not found then
    raise exception 'Storage bucket portfolio-originals does not exist.';
  end if;
end
$$;
