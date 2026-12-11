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

3. Apply `supabase/migrations/001_portfolio.sql` in the Supabase SQL editor. It creates galleries and image metadata, row-level security policies, and two storage buckets:
   - `portfolio-public`: optimized WebP images available to site visitors.
   - `portfolio-originals`: private originals accessible only to studio admins.
4. Create an administrator in Supabase Authentication, then set the user's **app metadata** to:

   ```json
   { "role": "admin" }
   ```

   Set this in the Supabase dashboard or through a trusted server-side admin process. Never put a Supabase service-role key in browser code or `NEXT_PUBLIC_*` variables.
5. Visit `/admin/login`. Create a gallery, add images with meaningful alt text, then publish it. Public portfolio pages read published galleries from Supabase.

The upload endpoint accepts JPEG, PNG, WebP, and AVIF files up to 12 MB each, processes them to WebP (maximum 2600 px), stores originals privately, and preserves image order and alt text.

## Contact email

Set these server-only variables to enable the enquiry form:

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
- `/portfolio` and `/portfolio/[slug]` — filterable gallery and individual stories
- `/about`, `/services`, `/journal`, `/contact`, `/privacy`
- `/admin/login` and `/admin` — protected gallery management
- `/api/contact` — validated enquiry email
- `/api/admin/galleries` — authenticated gallery creation and listing
- `/api/admin/galleries/[id]/images` — authenticated photo upload and optimization
