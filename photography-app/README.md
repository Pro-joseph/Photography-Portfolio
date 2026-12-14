# Aurelle Studio

A responsive photography portfolio built with Next.js, TypeScript, and Supabase. Public pages use sample portfolio content until Supabase is configured; the studio admin can then create galleries, upload original photographs, and publish optimized versions.

## Run locally

```powershell
cd photography-app
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without Supabase, public pages use the sample projects in `src/lib/site.ts`; the admin explains which backend configuration is missing.

## Supabase setup

1. Create a Supabase project.
2. Copy the project URL and anon/publishable key to `.env.local`:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

3. Apply `supabase/migrations/001_portfolio.sql`, `supabase/migrations/002_editorial_gallery.sql`, `supabase/migrations/003_site_appearance.sql`, `supabase/migrations/004_private_gallery_images.sql`, `supabase/migrations/005_site_name.sql`, `supabase/migrations/006_gallery_deletion.sql`, `supabase/migrations/007_large_gallery_originals.sql`, `supabase/migrations/008_image_crop_positions.sql`, `supabase/migrations/009_site_content.sql`, `supabase/migrations/010_journal_principles.sql`, `supabase/migrations/011_mobile_hero_image.sql`, and `supabase/migrations/012_brand_logo_and_icon.sql` in the Supabase SQL editor. The migrations create galleries and image metadata, row-level security policies, and two storage buckets:
   - `portfolio-public`: private optimized WebP images. Public pages use time-limited signed URLs for published gallery images and site-appearance images.
   - `portfolio-originals`: private originals accessible only to studio admins.
   The second migration adds editorial layout and featured-work settings, upload idempotency, retryable storage cleanup, and secure draft previews. It also limits public access to optimized images in published galleries. The third migration enables site image and color settings. The fourth makes optimized gallery images private and migrates cover references to storage paths. The fifth adds the editable site name; the sixth adds transactional gallery deletion with retryable cleanup; the seventh raises the private-original bucket limit to 100 MB per photograph; the eighth stores non-destructive crop framing for site-appearance images and gallery photographs; the ninth enables persistent structured editing for public-site copy and links; the tenth migrates Journal principles and story assignments into editable records; the eleventh adds an independent mobile homepage hero image; the twelfth adds configurable site-logo and browser-icon images. Set the Supabase project's global file-size limit to at least 100 MB as well. For an existing deployment, deploy this signed-URL code before applying the fourth migration.
4. Create an administrator in Supabase Authentication, then set the user's **app metadata** to:

   ```json
   { "role": "admin" }
   ```

   Set this in the Supabase dashboard or through a trusted server-side admin process. Never put a Supabase service-role key in browser code or `NEXT_PUBLIC_*` variables.
5. Visit `/admin/login`. Save a gallery as a draft, choose its editorial layout, and add images with meaningful alt text. The upload queue optimizes each image to WebP (maximum 2400 px, quality 86), then uploads originals and optimized copies directly to Supabase Storage through authenticated resumable uploads. The app server only receives upload metadata, verifies both stored files, and saves the gallery record. Review the draft using its preview link, then publish it.

The admin workspace supports batches of up to 100 images, with private gallery originals up to 100 MB each and public WebP copies limited to 10 MB, plus individual retries, drag-and-drop ordering, metadata edits, replacements, cover selection, and deletion. Crop framing can be adjusted per gallery photograph and per Site Appearance image slot; it changes the displayed position without modifying the uploaded file. Reordering is saved atomically through `reorder_gallery_images`; any pending storage cleanup can be retried from the dashboard. The **Site appearance** panel controls the site logo and browser icon, separate desktop and mobile homepage hero photographs, About and Services photographs, plus the public color palette. The configured logo appears in the public header/footer and studio screens; the icon is used for browser tabs and bookmarks. Uploaded images up to 100 MB are optimized to WebP before upload, and only the public-sized image is stored. The **Site content** panel controls public page copy, metadata, destinations, social links, header/footer navigation, editable Journal principles, and individual Journal story photos. Principles can be added, renamed, reordered, and removed after their stories are reassigned; stories remain grouped by principle and open in an immersive gallery viewer. Journal images are optimized to WebP before upload.

## Contact email

Set these server-only variables to enable the enquiry form. `CONTACT_EMAIL` is the inbox for submissions; the public email shown in links is editable under **Site content**:

```dotenv
RESEND_API_KEY=
RESEND_FROM_EMAIL=
CONTACT_EMAIL=
```

Verify the sender domain with Resend before production. If email is not configured, the form returns an explicit setup message and the studio email link remains available.

## Branding and production

- Replace the sample images and copy in `src/lib/site.ts` and the page components with the photographer's approved portfolio, identity, location, and contact details.
- Replace `hello@example.com` and the sample social URL in `src/lib/site.ts`.
- Set `NEXT_PUBLIC_SITE_URL` to the canonical production origin for metadata and sitemap URLs.
- The remote Unsplash photos are illustrative placeholders; do not treat them as client work or as the photographer's own portfolio.
- Run `npm run lint`, `npm run typecheck`, and `npm run build` before deployment.

## Routes

- `/` — editorial homepage
- `/portfolio` and `/portfolio/[slug]` — editorial galleries and individual stories with an immersive viewer
- `/about`, `/services`, `/journal` (principle galleries), `/contact`, `/privacy`
- `/admin/login` and `/admin` — protected gallery management
- `/api/contact` — validated enquiry email
- `/api/admin/galleries` — authenticated gallery creation and listing
- `/api/admin/galleries/[id]/images` — authenticated photo upload and atomic reordering
- `/api/admin/galleries/[id]/images/[imageId]` — metadata, replacement, and deletion
- `/api/admin/storage-cleanup` — retry authenticated storage cleanup jobs
- `/api/admin/site-appearance` — authenticated site image and color settings
- `/api/admin/site-content` — authenticated public-site content and link settings
- `/api/admin/site-content/images` — authenticated Journal story photo uploads
