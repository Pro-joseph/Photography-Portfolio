import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { ProjectCard } from "@/components/project-card";
import { SectionTitle } from "@/components/section-title";
import { cropPositionStyle } from "@/lib/image-crop";
import { getHomepageProjects } from "@/lib/projects";
import { getSiteAppearance, getSiteName } from "@/lib/site-appearance";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [projects, appearance, siteName] = await Promise.all([
    getHomepageProjects(),
    getSiteAppearance(),
    getSiteName(),
  ]);

  return (
    <main className="home-page" id="main-content">
      <section className="home-hero" aria-labelledby="home-title">
        <Image
          alt="Mountain peaks fading into the morning mist"
          className="home-hero-image"
          fill
          priority
          sizes="100vw"
          src={appearance.images.homeHero}
          style={{ objectPosition: cropPositionStyle(appearance.imageCrops.homeHero) }}
        />
        <div className="home-hero-shade" aria-hidden="true" />
        <div className="home-hero-copy">
          <p className="eyebrow"><span className="status-dot" /> {site.descriptor}</p>
          <h1 id="home-title">Where the light<br /><em>finds us.</em></h1>
          <p className="home-hero-intro">
            Artful photographs for the people, places and in-between moments worth keeping.
          </p>
          <Link className="home-hero-link" href="#selected-work">
            Explore the stories <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </div>
        <div className="home-hero-caption">
          <span>{siteName}</span>
          <span>Photographs made with feeling</span>
        </div>
        <a className="home-scroll-cue" href="#selected-work" aria-label="Scroll to selected work">
          <span>Scroll to discover</span><ArrowDown aria-hidden="true" size={15} />
        </a>
      </section>

      <section className="intro-section">
        <p className="eyebrow">A note on seeing</p>
        <div className="intro-content">
          <h2>
            A little less posed.<br />
            A little more <em>you.</em>
          </h2>
          <div className="intro-aside">
            <span className="small-rule" />
            <p>
              I make photographs that feel like memory: honest, unhurried and full of the things
              you only notice when you stay a little longer.
            </p>
            <Link className="text-link" href="/about">
              A little about me <ArrowUpRight aria-hidden="true" size={15} />
            </Link>
          </div>
        </div>
      </section>

      <section className="selected-section" id="selected-work">
        <div className="section-shell">
          <SectionTitle
            eyebrow="A few recent stories"
            title="Selected work"
            detail="A collection of people, places and moments, each with a little of its own magic."
          />
          {projects.length > 0 ? (
            <div className="featured-editorial-grid">
              {projects.map((project, index) => (
                <ProjectCard
                  className={`featured-story featured-story-${index + 1}`}
                  key={project.id}
                  project={project}
                />
              ))}
            </div>
          ) : (
            <div className="work-empty-state">
              <div>
                <p className="eyebrow">A note from the studio</p>
                <h3>The next story could be yours.</h3>
              </div>
              <div className="work-empty-aside">
                <p>
                  New photographs are being gathered here. Let&apos;s start planning the one you
                  want to tell.
                </p>
                <Link className="text-link" href="/contact">
                  Start a conversation <ArrowUpRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </div>
          )}
          <Link className="outline-link" href="/portfolio">
            View the full portfolio <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </section>

      <section className="quote-section">
        <div className="quote-mark" aria-hidden="true">“</div>
        <blockquote>
          The best photographs don&apos;t ask you to look. They make you feel like you&apos;re there.
        </blockquote>
        <p className="eyebrow">The way I like to work</p>
      </section>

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
          <p className="eyebrow">Made for your kind of story</p>
          <h2>Good things<br />happen <em>naturally.</em></h2>
          <p>
            Portraits that feel like you. A wedding day remembered as it really felt. A thoughtful
            image library for the next chapter of your brand.
          </p>
          <Link className="text-link" href="/services">
            Discover the sessions <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </section>

      <section className="contact-banner">
        <p className="eyebrow">The beginning of something</p>
        <h2>Have a story<br />in <em>mind?</em></h2>
        <Link className="round-link" href="/contact" aria-label="Get in touch">
          <ArrowUpRight aria-hidden="true" size={23} />
        </Link>
        <span className="contact-note">Tell me what you&apos;re dreaming up. I&apos;d love to hear.</span>
      </section>
    </main>
  );
}
