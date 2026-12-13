update public.galleries as gallery
set cover_image = image.public_path
from public.gallery_images as image
where image.gallery_id = gallery.id
  and gallery.cover_image = image.image_url;

update public.gallery_images
set image_url = public_path
where image_url is distinct from public_path;

update storage.buckets
set public = false
where id = 'portfolio-public';
