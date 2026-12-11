import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { ProjectCard } from "@/components/project-card";
import { SectionTitle } from "@/components/section-title";
import { getHomepageProjects } from "@/lib/projects";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

const heroImage =
  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=2200&q=88";

export default async function HomePage() {
  const projects = await getHomepageProjects();

  return (
    <main id="main-content">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow hero-label"><span className="status-dot" /> {site.descriptor}</p>
          <h1>For the feeling<br />you <em>can&apos;t</em> forget.</h1>
          <p className="hero-intro">
            Artful photographs for the people, places and little in-between moments that make a life.
          </p>
          <Link className="text-link hero-link" href="/portfolio">
            Explore the work <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
          <div className="hero-index"><span>01</span><span className="index-line" /><span>04</span></div>
        </div>
        <div className="hero-visual">
          <Image
            alt="A quiet fashion portrait in warm afternoon light"
            className="hero-image"
            fill
            priority
            sizes="(max-width: 760px) 100vw, 55vw"
            src={heroImage}
          />
          <div className="hero-image-note">
            <span>01 / 04</span>
            <span>Frames from a softer place</span>
          </div>
          <div className="hero-vertical-note">INDEPENDENT PHOTOGRAPHY</div>
        </div>
        <a className="scroll-cue" href="#selected-work" aria-label="Scroll to selected work">
          <ArrowDown aria-hidden="true" size={14} /> SCROLL TO EXPLORE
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
          <div className="featured-grid">
            {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
          </div>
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
            src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1400&q=85"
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
