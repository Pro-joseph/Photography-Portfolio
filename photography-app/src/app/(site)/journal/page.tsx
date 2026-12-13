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
  return content.pages.journal.metadata;
}

export default async function JournalPage() {
  const [appearance, content] = await Promise.all([getSiteAppearance(), getSiteContent()]);
  if (!content.visibility.pages.journal) notFound();
  const copy = content.pages.journal;

  return (
    <main className="page-main journal-page" id="main-content">
      {content.visibility.sections.journal.intro ? (
      <section className="page-intro">
        <p className="eyebrow">{copy.intro.eyebrow}</p>
        <h1>{copy.intro.titleFirst}<br /><em>{copy.intro.titleSecond}</em></h1>
        <div className="page-intro-foot">
          <p>{copy.intro.body}</p>
          <span>{copy.intro.aside}</span>
        </div>
      </section>
      ) : null}
      {content.visibility.sections.journal.stories ? (
      <section className="journal-list">
        {copy.stories.map((story, index) => (
          <article className={`journal-card${index === 0 ? " journal-featured" : ""}`} key={story.title}>
            <div className="journal-image">
              <Image
                alt=""
                fill
                sizes={index === 0 ? "(max-width: 760px) 100vw, 60vw" : "(max-width: 760px) 100vw, 30vw"}
                src={appearance.images[story.imageId]}
                style={{ objectPosition: cropPositionStyle(appearance.imageCrops[story.imageId]) }}
              />
            </div>
            <div className="journal-card-copy">
              <p className="eyebrow">{story.category} · {story.date}</p>
              <h2>{story.title}</h2>
              <SiteLink className="text-link" href={story.action.href}>
                {story.action.label} <ArrowUpRight size={15} />
              </SiteLink>
            </div>
          </article>
        ))}
      </section>
      ) : null}
    </main>
  );
}
