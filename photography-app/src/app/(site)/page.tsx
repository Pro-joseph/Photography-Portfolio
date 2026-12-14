import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";
import { ProjectCard } from "@/components/project-card";
import { SectionTitle } from "@/components/section-title";
import { SiteLink } from "@/components/site-link";
import { cropPositionStyle } from "@/lib/image-crop";
import { getHomepageProjects } from "@/lib/projects";
import { getSiteAppearance, getSiteName } from "@/lib/site-appearance";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const [siteName, content] = await Promise.all([getSiteName(), getSiteContent()]);
  return {
    title: { absolute: `${siteName} — ${content.pages.home.metadata.title}` },
    description: content.pages.home.metadata.description,
  };
}

export default async function HomePage() {
  const content = await getSiteContent();
  if (!content.visibility.pages.home) notFound();
  const [projects, appearance, siteName] = await Promise.all([
    getHomepageProjects(),
    getSiteAppearance(),
    getSiteName(),
  ]);
  const copy = content.pages.home;

  return (
    <main className="home-page" id="main-content">
      {content.visibility.sections.home.hero ? (
      <section className="home-hero" aria-labelledby="home-title">
        <picture className="home-hero-picture">
          <source media="(max-width: 700px)" srcSet={appearance.images.homeHeroMobile} />
          <Image
            alt={copy.hero.imageAlt}
            className="home-hero-image"
            fill
            priority
            sizes="100vw"
            src={appearance.images.homeHero}
            style={{
              "--home-hero-desktop-position": cropPositionStyle(appearance.imageCrops.homeHero),
              "--home-hero-mobile-position": cropPositionStyle(appearance.imageCrops.homeHeroMobile),
            } as CSSProperties}
          />
        </picture>
        <div className="home-hero-shade" aria-hidden="true" />
        <div className="home-hero-copy">
          <p className="eyebrow"><span className="status-dot" /> {content.identity.descriptor}</p>
          <h1 id="home-title">{copy.hero.titleFirst}<br /><em>{copy.hero.titleSecond}</em></h1>
          <p className="home-hero-intro">{copy.hero.intro}</p>
          <SiteLink className="home-hero-link" href={copy.hero.action.href}>
            {copy.hero.action.label} <ArrowUpRight aria-hidden="true" size={16} />
          </SiteLink>
        </div>
        <div className="home-hero-caption">
          <span>{siteName}</span>
          <span>{copy.hero.caption}</span>
        </div>
        <SiteLink
          aria-label={copy.hero.scrollAriaLabel}
          className="home-scroll-cue"
          href={copy.hero.scrollHref}
        >
          <span>{copy.hero.scrollLabel}</span><ArrowDown aria-hidden="true" size={15} />
        </SiteLink>
      </section>
      ) : null}

      {content.visibility.sections.home.intro ? (
      <section className="intro-section">
        <p className="eyebrow">{copy.intro.eyebrow}</p>
        <div className="intro-content">
          <h2>
            {copy.intro.titleFirst}<br />
            {copy.intro.titleSecond} <em>{copy.intro.titleEmphasis}</em>
          </h2>
          <div className="intro-aside">
            <span className="small-rule" />
            <p>{copy.intro.body}</p>
            <SiteLink className="text-link" href={copy.intro.action.href}>
              {copy.intro.action.label} <ArrowUpRight aria-hidden="true" size={15} />
            </SiteLink>
          </div>
        </div>
      </section>
      ) : null}

      {content.visibility.sections.home.selectedWork ? (
      <section className="selected-section" id="selected-work">
        <div className="section-shell">
          <SectionTitle
            eyebrow={copy.selected.eyebrow}
            title={copy.selected.title}
            detail={copy.selected.detail}
          />
          {projects.length > 0 ? (
            <div className="featured-editorial-grid">
              {projects.map((project, index) => (
                <ProjectCard
                  className={`featured-story featured-story-${index + 1}`}
                  key={project.id}
                  index={index}
                  project={project}
                />
              ))}
            </div>
          ) : (
            <div className="work-empty-state">
              <div>
                <p className="eyebrow">{copy.selected.emptyEyebrow}</p>
                <h3>{copy.selected.emptyTitle}</h3>
              </div>
              <div className="work-empty-aside">
                <p>{copy.selected.emptyBody}</p>
                <SiteLink className="text-link" href={copy.selected.emptyAction.href}>
                  {copy.selected.emptyAction.label} <ArrowUpRight aria-hidden="true" size={16} />
                </SiteLink>
              </div>
            </div>
          )}
          <SiteLink className="outline-link" href={copy.selected.allAction.href}>
            {copy.selected.allAction.label} <ArrowUpRight aria-hidden="true" size={16} />
          </SiteLink>
        </div>
      </section>
      ) : null}

      {content.visibility.sections.home.quote ? (
      <section className="quote-section">
        <div className="quote-mark" aria-hidden="true">“</div>
        <blockquote>
          {copy.quote.text}
        </blockquote>
        <p className="eyebrow">{copy.quote.eyebrow}</p>
      </section>
      ) : null}

      {content.visibility.sections.home.services ? (
      <section className="services-strip">
        <div className="services-image">
          <Image
            alt="Soft sunlight falling across a portrait"
            fill
            sizes="(max-width: 760px) 100vw, 50vw"
            src={appearance.images.homeServices}
            style={{ objectPosition: cropPositionStyle(appearance.imageCrops.homeServices) }}
          />
        </div>
        <div className="services-copy">
          <p className="eyebrow">{copy.services.eyebrow}</p>
          <h2>
            {copy.services.titleFirst}<br />
            {copy.services.titleSecond} <em>{copy.services.titleEmphasis}</em>
          </h2>
          <p>{copy.services.body}</p>
          <SiteLink className="text-link" href={copy.services.action.href}>
            {copy.services.action.label} <ArrowUpRight aria-hidden="true" size={16} />
          </SiteLink>
        </div>
      </section>
      ) : null}

      {content.visibility.sections.home.contact ? (
      <section className="contact-banner">
        <p className="eyebrow">{copy.contact.eyebrow}</p>
        <h2>
          {copy.contact.titleFirst}<br />
          {copy.contact.titleSecond} <em>{copy.contact.titleEmphasis}</em>
        </h2>
        <SiteLink
          className="round-link"
          href={copy.contact.actionHref}
          aria-label={copy.contact.actionAriaLabel}
        >
          <ArrowUpRight aria-hidden="true" size={23} />
        </SiteLink>
        <span className="contact-note">{copy.contact.note}</span>
      </section>
      ) : null}
    </main>
  );
}
