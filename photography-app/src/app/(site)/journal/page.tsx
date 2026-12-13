import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { JournalImage } from "@/components/journal-image";
import { SiteLink } from "@/components/site-link";
import { getSiteAppearance } from "@/lib/site-appearance";
import { getJournalStorySlug } from "@/lib/site-content";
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
            <article className={`journal-card${index === 0 ? " journal-featured" : ""}`} key={`${story.slug}-${story.title}-${index}`}>
              <SiteLink
                aria-label={`${story.action.label}: ${story.title}`}
                className="journal-card-link"
                href={`/journal/${getJournalStorySlug(copy.stories, index)}`}
              >
                <JournalImage
                  sizes={index === 0 ? "(max-width: 760px) 100vw, 60vw" : "(max-width: 760px) 100vw, 30vw"}
                  src={appearance.images[story.imageId]}
                />
                <div className="journal-card-copy">
                  <p className="eyebrow">{story.category} · {story.date}</p>
                  <h2>{story.title}</h2>
                  <span className="text-link">
                    {story.action.label} <ArrowUpRight aria-hidden="true" size={15} />
                  </span>
                </div>
              </SiteLink>
            </article>
          ))}
        </section>
      ) : null}
    </main>
  );
}
