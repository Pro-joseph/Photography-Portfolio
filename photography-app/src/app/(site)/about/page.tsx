import Image from "next/image";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { SiteLink } from "@/components/site-link";
import { cropPositionStyle } from "@/lib/image-crop";
import { getSiteAppearance } from "@/lib/site-appearance";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return content.pages.about.metadata;
}

export default async function AboutPage() {
  const [appearance, content] = await Promise.all([getSiteAppearance(), getSiteContent()]);
  if (!content.visibility.pages.about) notFound();
  const copy = content.pages.about;

  return (
    <main className="page-main" id="main-content">
      {content.visibility.sections.about.intro ? (
      <section className="page-intro">
        <p className="eyebrow">{copy.intro.eyebrow}</p>
        <h1>{copy.intro.titleFirst}<br /><em>{copy.intro.titleSecond}</em></h1>
        <div className="page-intro-foot">
          <p>{copy.intro.body}</p>
          <span>{content.identity.location.toUpperCase()}</span>
        </div>
      </section>
      ) : null}
      {content.visibility.sections.about.story ? (
      <section className="about-story">
        <div className="about-portrait">
          <Image
            alt={copy.portraitAlt}
            fill
            sizes="(max-width: 760px) 100vw, 45vw"
            src={appearance.images.aboutPortrait}
            style={{ objectPosition: cropPositionStyle(appearance.imageCrops.aboutPortrait) }}
          />
          <span>{copy.portraitCaption}</span>
        </div>
        <div className="about-copy">
          <p className="eyebrow">{copy.story.eyebrow}</p>
          <h2>{copy.story.titleFirst} <em>{copy.story.titleSecond}</em></h2>
          {copy.story.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <SiteLink className="text-link" href={copy.story.action.href}>
            {copy.story.action.label} <ArrowUpRight aria-hidden="true" size={15} />
          </SiteLink>
        </div>
      </section>
      ) : null}
      {content.visibility.sections.about.values ? (
      <section className="about-note">
        <p className="eyebrow">{copy.valuesEyebrow}</p>
        <div className="about-values">
          {copy.values.map((value, index) => (
            <p key={`${value}-${index}`}>{value} <span>{String(index + 1).padStart(2, "0")}</span></p>
          ))}
        </div>
      </section>
      ) : null}
    </main>
  );
}
