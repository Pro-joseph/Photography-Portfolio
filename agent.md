# Luxury Photography Portfolio Website

## 1. Project Overview

A premium, responsive photography portfolio website designed to showcase a photographer's work, build a personal brand, and generate client enquiries.

The website follows a **Luxury Editorial** design direction, combining warm ivory backgrounds, champagne accents, elegant typography, immersive photography, and subtle animations.

### Project Information

| Item                 | Specification                      |
| -------------------- | ---------------------------------- |
| Project Name         | Personal Photography Portfolio     |
| Brand Identity       | Personal Photographer Name         |
| Website Type         | Professional Photography Portfolio |
| Framework            | Next.js                            |
| Frontend             | React                              |
| Language             | TypeScript                         |
| Architecture         | Next.js App Router                 |
| Styling              | CSS / Tailwind CSS                 |
| Design Direction     | Luxury Editorial                   |
| Color Palette        | Warm Ivory & Champagne             |
| Main Language        | English                            |
| Additional Languages | French and Arabic (optional)       |
| Responsive Design    | Mobile, Tablet, Desktop            |
| SEO                  | Technical SEO and Image SEO        |
| Deployment           | Vercel                             |
| Database             | Optional — Supabase                |

### Main Objective

Create a professional digital photography exhibition that:

- Showcases photography across multiple categories.
- Establishes a recognizable personal photography brand.
- Presents projects through elegant visual galleries.
- Attracts potential clients and business opportunities.
- Allows visitors to contact the photographer.
- Provides a foundation for future business management features.

---

## 2. Visual Identity and Design System

### 2.1 Color Palette

| Color         | HEX       | Usage                |
| ------------- | --------- | -------------------- |
| Warm Ivory    | `#F8F5EF` | Main background      |
| Soft Cream    | `#EEE7DC` | Secondary sections   |
| Champagne     | `#C4AD8A` | Accents and details  |
| Dark Charcoal | `#29251F` | Primary typography   |
| Muted Taupe   | `#81796F` | Secondary typography |
| Light Border  | `#DED6CA` | Dividers and borders |

### 2.2 Typography

| Usage            | Font               | Weight  |
| ---------------- | ------------------ | ------- |
| Main Headings    | Cormorant Garamond | 400     |
| Section Headings | Cormorant Garamond | 400–500 |
| Body Text        | DM Sans            | 400     |
| Navigation       | DM Sans            | 500     |
| Small Labels     | DM Sans            | 500     |

### 2.3 Design Principles

- Elegant and minimalist visual identity.
- Large editorial typography.
- Generous whitespace.
- Large photography with varied aspect ratios.
- Asymmetric gallery layouts.
- Thin borders and subtle champagne accents.
- Minimal buttons and navigation.
- Natural image colors without excessive filters.
- Smooth transitions and subtle hover effects.
- Consistent visual hierarchy.

### 2.4 Responsive Design Specifications

| Element            |  Desktop |   Mobile |
| ------------------ | -------: | -------: |
| Main Content Width |   1440px |     100% |
| Side Padding       |     7–9% |     5–6% |
| Navigation Height  |     90px |     75px |
| Hero Height        | 85–100vh | 75–85svh |
| Section Spacing    |    120px |     70px |
| Image Spacing      |  30–40px |  16–20px |
| Body Text          |  13–16px |  13–15px |
| Main Heading       | 80–115px |  55–75px |

These values are initial design guidelines and should be adjusted during responsive testing.

---

## 3. Website Structure and Sitemap

### Main Pages

| Page            | Route               | Description                           |
| --------------- | ------------------- | ------------------------------------- |
| Homepage        | `/`                 | Main landing page and featured work   |
| Portfolio       | `/portfolio`        | Complete photography gallery          |
| Project Details | `/portfolio/[slug]` | Individual photography projects       |
| About           | `/about`            | Photographer biography and experience |
| Services        | `/services`         | Photography services and packages     |
| Journal         | `/journal`          | Photography articles and stories      |
| Contact         | `/contact`          | Contact form and booking enquiries    |
| Client Gallery  | `/client-gallery`   | Private photography galleries         |
| Privacy Policy  | `/privacy`          | Privacy and legal information         |

### 3.1 Homepage

The homepage should contain:

1. Navigation Bar

   - Personal logo or photographer name.
   - Home.
   - Portfolio.
   - About.
   - Services.
   - Journal.
   - Contact.
   - Contact CTA.

2. Hero Section

   - Full-screen editorial photograph.
   - Photographer name or brand.
   - Main headline.
   - Short introduction.
   - Explore Portfolio button.
   - Location and availability information.

3. Introduction Section

   - Short photographer introduction.
   - Creative philosophy.
   - Photography approach.

4. Featured Projects

   - Four to six featured photography projects.
   - Large editorial images.
   - Project titles.
   - Photography categories.
   - Links to individual projects.

5. Photography Categories

   - Portraits.
   - Fashion.
   - Weddings.
   - Events.
   - Commercial.
   - Products.
   - Lifestyle.
   - Travel.

6. About Preview

   - Photographer portrait.
   - Short biography.
   - Link to About page.

7. Services Preview

   - Photography services.
   - Short descriptions.
   - Contact CTA.

8. Testimonials

   - Client names.
   - Feedback.
   - Optional client photographs.

9. Contact Section

   - Contact invitation.
   - Email.
   - WhatsApp.
   - Social media links.

10. Footer

    - Logo.
    - Navigation links.
    - Social media.
    - Copyright information.

### 3.2 Portfolio Page

The portfolio page should function as a professional photography exhibition.

#### Photography Categories

1. Portrait Photography
2. Fashion Photography
3. Wedding Photography
4. Event Photography
5. Commercial Photography
6. Product Photography
7. Lifestyle Photography
8. Travel and Landscape Photography

#### Gallery Features

- Dynamic category filtering.
- Masonry gallery layout.
- Different image aspect ratios.
- Elegant hover interactions.
- Fullscreen lightbox.
- Previous and next navigation.
- Keyboard navigation.
- Touch gestures.
- Image captions (optional).
- Related projects.
- Lazy loading.
- Image optimization.

### 3.3 Individual Project Page

Every photography project should have its own dedicated page.

Required content:

- Project title.
- Project slug.
- Photography category.
- Cover photograph.
- Project description.
- Location.
- Project date.
- Photography gallery.
- Image captions (optional).
- Related projects.
- Previous and next project navigation.

### 3.4 About Page

Required content:

- Photographer portrait.
- Professional biography.
- Photography experience.
- Creative philosophy.
- Photography approach.
- Equipment and techniques (optional).
- Location and availability.
- Social media links.
- Contact CTA.

### 3.5 Services Page

Photography services:

- Portrait Photography.
- Fashion Photography.
- Wedding Photography.
- Event Photography.
- Commercial Photography.
- Product Photography.
- Lifestyle Photography.
- Travel Photography.

Each service should contain:

- Service title.
- Description.
- Representative photographs.
- What's included.
- Optional pricing or packages.
- Booking CTA.

### 3.6 Journal Page

A photography journal for publishing:

- Behind-the-scenes stories.
- Photography projects.
- Photography tips.
- Creative inspiration.
- Client stories.
- Photography experiences.

### 3.7 Contact Page

Contact form fields:

| Field               | Requirement |
| ------------------- | ----------- |
| Full Name           | Required    |
| Email               | Required    |
| Phone Number        | Optional    |
| Photography Service | Required    |
| Project Date        | Optional    |
| Budget              | Optional    |
| Message             | Required    |

Additional functionality:

- Form validation.
- Email delivery.
- Spam protection.
- Success and error messages.
- WhatsApp integration.
- Instagram link.
- Business email.

### 3.8 Private Client Galleries

Optional advanced functionality:

- Password-protected albums.
- Secure client access.
- Private image galleries.
- Image favorites.
- Download permissions.
- Album expiration.
- Client-specific gallery links.

Private galleries must use server-side authentication and authorization rather than frontend-only protection.

---

## 4. Photography and Image Specifications

Photography is the primary content of this website. Image quality and presentation should be prioritized.

### 4.1 Recommended Image Dimensions

| Image Type        | Dimensions    | Format      |
| ----------------- | ------------- | ----------- |
| Hero Image        | 2400 × 1600px | WebP / AVIF |
| Landscape Gallery | 2000 × 1333px | WebP / AVIF |
| Portrait Gallery  | 1400 × 2000px | WebP / AVIF |
| Square Images     | 1400 × 1400px | WebP / AVIF |
| Thumbnails        | 600 × 600px   | WebP        |
| About Portrait    | 1200 × 1600px | WebP        |

### 4.2 Image Optimization

- Use Next.js Image component.
- Use WebP and AVIF where appropriate.
- Implement responsive image sizes.
- Enable lazy loading for gallery images.
- Prioritize the hero image.
- Provide meaningful alt text.
- Avoid loading all gallery images immediately.
- Use an image CDN when the portfolio grows.

Recommended image export quality: 75–85, adjusted according to image detail and file size.

Original photographs should be stored separately from optimized website versions.

---

## 5. Technology Stack

### 5.1 Core Technologies

| Technology         | Purpose            | Priority    |
| ------------------ | ------------------ | ----------- |
| Next.js            | Main framework     | Required    |
| React              | UI components      | Required    |
| TypeScript         | Type safety        | Required    |
| CSS / Tailwind CSS | Styling            | Required    |
| Next.js App Router | Routing            | Required    |
| Lucide React       | Icons              | Recommended |
| Framer Motion      | Animations         | Recommended |
| Next/Image         | Image optimization | Required    |

### 5.2 Additional Technologies

| Technology      | Purpose                 |
| --------------- | ----------------------- |
| React Hook Form | Contact form management |
| Zod             | Form validation         |
| Supabase        | Database and storage    |
| Resend          | Email delivery          |
| Vercel          | Hosting and deployment  |
| GitHub          | Source control          |

### 5.3 Installation

Create the Next.js application:

```bash
npx create-next-app@latest photography-portfolio
```

Recommended configuration:

- TypeScript: Yes
- ESLint: Yes
- Tailwind CSS: Optional
- App Router: Yes
- Source Directory: Optional
- Import Alias: `@/*`

Install additional dependencies:

```bash
npm install lucide-react framer-motion

npm install react-hook-form zod @hookform/resolvers

npm install @supabase/supabase-js

npm install resend
```

Not all dependencies are required for the initial release.

---

## 6. Project Architecture

Recommended folder structure:

```text
photography-portfolio/
│
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── globals.css
│   │
│   ├── portfolio/
│   │   ├── page.tsx
│   │   └── [slug]/
│   │       └── page.tsx
│   │
│   ├── about/
│   │   └── page.tsx
│   │
│   ├── services/
│   │   └── page.tsx
│   │
│   ├── journal/
│   │   ├── page.tsx
│   │   └── [slug]/
│   │       └── page.tsx
│   │
│   ├── contact/
│   │   └── page.tsx
│   │
│   ├── client-gallery/
│   │   └── page.tsx
│   │
│   ├── privacy/
│   │   └── page.tsx
│   │
│   └── api/
│       └── contact/
│           └── route.ts
│
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx
│   │   ├── Footer.tsx
│   │   └── MobileMenu.tsx
│   │
│   ├── home/
│   │   ├── Hero.tsx
│   │   ├── Introduction.tsx
│   │   ├── FeaturedWork.tsx
│   │   ├── AboutPreview.tsx
│   │   ├── ServicesPreview.tsx
│   │   └── Testimonials.tsx
│   │
│   ├── portfolio/
│   │   ├── Gallery.tsx
│   │   ├── GalleryFilter.tsx
│   │   ├── GalleryGrid.tsx
│   │   ├── MasonryGallery.tsx
│   │   ├── Lightbox.tsx
│   │   └── ProjectCard.tsx
│   │
│   ├── about/
│   ├── services/
│   ├── contact/
│   └── ui/
│
├── data/
│   ├── projects.ts
│   ├── categories.ts
│   ├── services.ts
│   └── testimonials.ts
│
├── lib/
│   ├── supabase.ts
│   ├── validation.ts
│   └── utils.ts
│
├── types/
│   └── index.ts
│
├── public/
│   ├── images/
│   │   ├── hero/
│   │   ├── portraits/
│   │   ├── weddings/
│   │   ├── fashion/
│   │   ├── products/
│   │   └── travel/
│   │
│   └── logo/
│
├── .env.local
├── package.json
└── README.md
```

---

## 7. Database Specifications

The first version can use static TypeScript or JSON data.

For future dynamic content management, Supabase with PostgreSQL is recommended.

### 7.1 Database Tables

#### Projects

| Column      | Type      |
| ----------- | --------- |
| id          | UUID      |
| title       | TEXT      |
| slug        | TEXT      |
| description | TEXT      |
| category_id | UUID      |
| cover_image | TEXT      |
| published   | BOOLEAN   |
| created_at  | TIMESTAMP |

#### Categories

| Column      | Type |
| ----------- | ---- |
| id          | UUID |
| name        | TEXT |
| slug        | TEXT |
| description | TEXT |

#### Images

| Column     | Type    |
| ---------- | ------- |
| id         | UUID    |
| project_id | UUID    |
| image_url  | TEXT    |
| alt_text   | TEXT    |
| position   | INTEGER |

#### Services

| Column      | Type    |
| ----------- | ------- |
| id          | UUID    |
| title       | TEXT    |
| description | TEXT    |
| price       | NUMERIC |
| published   | BOOLEAN |

#### Testimonials

| Column      | Type    |
| ----------- | ------- |
| id          | UUID    |
| client_name | TEXT    |
| message     | TEXT    |
| published   | BOOLEAN |

#### Enquiries

| Column     | Type      |
| ---------- | --------- |
| id         | UUID      |
| name       | TEXT      |
| email      | TEXT      |
| service    | TEXT      |
| message    | TEXT      |
| status     | TEXT      |
| created_at | TIMESTAMP |

#### Clients

| Column | Type |
| ------ | ---- |
| id     | UUID |
| name   | TEXT |
| email  | TEXT |

#### Albums

| Column            | Type      |
| ----------------- | --------- |
| id                | UUID      |
| client_id         | UUID      |
| title             | TEXT      |
| access_token_hash | TEXT      |
| expires_at        | TIMESTAMP |

### 7.2 Database Relationships

- One category can have multiple projects.
- One project can contain multiple images.
- One client can have multiple albums.
- One album can contain multiple images.

Implement appropriate database indexes, foreign keys, authorization policies, and validation.

---

## 8. Functional Requirements

### Navigation

- Responsive navigation.
- Mobile menu.
- Logo navigation.
- Active page indication.
- Smooth scrolling.
- Contact CTA.

### Portfolio

- Dynamic category filters.
- Masonry gallery.
- Fullscreen lightbox.
- Previous and next navigation.
- Keyboard controls.
- Touch gestures.
- Image captions.
- Related projects.
- Lazy loading.

### Contact

- Form validation.
- Email delivery.
- Spam protection.
- Success and error messages.
- WhatsApp integration.

### Client Galleries

- Secure client access.
- Private albums.
- Image viewing.
- Favorites.
- Download permissions.
- Expiring access.

---

## 9. Animation and Interaction Specifications

Animations should be elegant, subtle, and consistent with the luxury identity.

Recommended interactions:

- Smooth page transitions.
- Image reveal on scroll.
- Subtle fade-in effects.
- Slow image zoom on hover.
- Elegant navigation transitions.
- Underline hover effects.
- Lightbox fade and scale transitions.
- Smooth gallery filtering.
- Subtle CTA interactions.

Avoid excessive animations, bouncing elements, flashy gradients, and unnecessary motion.

Respect the user's reduced-motion preferences.

---

## 10. SEO and Performance Requirements

### SEO

- Unique page titles.
- Unique meta descriptions.
- Descriptive image alt text.
- Open Graph metadata.
- Social sharing previews.
- XML sitemap.
- Robots.txt.
- Canonical URLs.
- Structured data for the photographer and applicable professional services.
- Semantic HTML.

### Performance

- Next.js image optimization.
- Responsive image loading.
- Lazy loading.
- Font optimization.
- Code splitting.
- Server Components by default.
- Minimize unnecessary client-side JavaScript.
- Optimize animations.
- Use CDN delivery where appropriate.

### Accessibility

Target WCAG 2.2 AA where practical.

- Keyboard-accessible navigation.
- Accessible lightbox controls.
- Sufficient color contrast.
- Form labels and error messages.
- Meaningful image alt text.
- Visible focus indicators.
- Reduced-motion support.

### Lighthouse Targets

| Category       | Target |
| -------------- | -----: |
| Performance    |    90+ |
| Accessibility  |    95+ |
| Best Practices |    95+ |
| SEO            |    95+ |

These are testing targets, not guaranteed scores.

---

## 11. Deployment Specifications

Recommended hosting: Vercel.

### Deployment Workflow

1. Create a GitHub repository.
2. Push the Next.js application.
3. Import the repository into Vercel.
4. Configure environment variables.
5. Deploy the production build.
6. Connect a custom domain.
7. Configure DNS.
8. Enable HTTPS.
9. Test all pages and forms.
10. Configure analytics and monitoring.

### Useful Documentation

- Next.js: [https://nextjs.org/docs](https://nextjs.org/docs)
- React: [https://react.dev/](https://react.dev/)
- Vercel: [https://vercel.com/docs](https://vercel.com/docs)
- Supabase: [https://supabase.com/docs](https://supabase.com/docs)
- Tailwind CSS: [https://tailwindcss.com/docs](https://tailwindcss.com/docs)

---

## 12. Development Roadmap

### Phase 1 — Branding and Homepage

- Establish brand identity.
- Create the design system.
- Implement navigation.
- Develop hero section.
- Implement featured projects.
- Create responsive homepage.
- Build footer.

### Phase 2 — Portfolio System

- Create photography categories.
- Implement gallery filtering.
- Build masonry layouts.
- Develop fullscreen lightbox.
- Implement image navigation.

### Phase 3 — Project Pages

- Dynamic project routing.
- Project details.
- Photography sequences.
- Related projects.
- SEO metadata.

### Phase 4 — Additional Pages

- About page.
- Services page.
- Journal.
- Contact page.

### Phase 5 — Business Features

- Contact form.
- Email notifications.
- WhatsApp integration.
- Optional client galleries.
- Optional database integration.

### Phase 6 — Optimization

- Image optimization.
- Performance testing.
- Accessibility testing.
- SEO configuration.
- Responsive testing.

### Phase 7 — Production

- Production build.
- GitHub integration.
- Vercel deployment.
- Domain configuration.
- Final quality assurance.

---

## 13. Project Acceptance Checklist

### Design

- [ ] Luxury editorial visual identity.
- [ ] Warm ivory and champagne color palette.
- [ ] Consistent typography.
- [ ] Responsive navigation.
- [ ] Desktop, tablet, and mobile layouts.

### Homepage

- [ ] Hero section.
- [ ] Introduction.
- [ ] Featured projects.
- [ ] Photography categories.
- [ ] About preview.
- [ ] Services preview.
- [ ] Testimonials.
- [ ] Contact CTA.
- [ ] Footer.

### Portfolio

- [ ] All photography categories.
- [ ] Dynamic category filtering.
- [ ] Masonry gallery.
- [ ] Fullscreen lightbox.
- [ ] Previous and next navigation.
- [ ] Keyboard navigation.
- [ ] Mobile touch controls.
- [ ] Individual project pages.

### Business Features

- [ ] Contact form.
- [ ] Form validation.
- [ ] Email delivery.
- [ ] WhatsApp integration.
- [ ] Social media links.
- [ ] Optional client galleries.

### Technical

- [ ] TypeScript.
- [ ] Next.js App Router.
- [ ] Image optimization.
- [ ] SEO metadata.
- [ ] Sitemap.
- [ ] Accessibility testing.
- [ ] Responsive testing.
- [ ] Production build succeeds.
- [ ] HTTPS configured.
- [ ] Custom domain connected.

---

## 14. Final Product Vision

The final website should feel like a premium photography exhibition rather than a generic portfolio template.

### Primary Goals

1. Build a recognizable personal photography brand.
2. Showcase multiple photography styles professionally.
3. Present photographs through immersive editorial galleries.
4. Deliver a premium user experience across all devices.
5. Generate photography bookings and commercial enquiries.
6. Provide a scalable foundation for future photography business tools.

### Recommended Development Strategy

**Stage 1 — Public Portfolio**

Build a fast, responsive, SEO-friendly website using static project data. Focus on design, photography presentation, portfolio navigation, and contact functionality.

**Stage 2 — Photography Business Platform**

Expand the website with:

- Admin dashboard.
- Project management.
- Dynamic photography uploads.
- Category management.
- Client management.
- Private photography galleries.
- Booking enquiry management.

This approach keeps the first release manageable while allowing the website to grow into a complete photography business platform.

---

**End of Project Specifications**

**Project:** Luxury Photography Portfolio
**Framework:** Next.js + React + TypeScript
**Design:** Editorial Luxury
**Palette:** Warm Ivory & Champagne
**Architecture:** Scalable and component-based
