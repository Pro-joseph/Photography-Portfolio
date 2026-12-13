import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { JournalImage } from "@/components/journal-image";
import { SiteLink } from "@/components/site-link";
import { getSiteAppearance } from "@/lib/site-appearance";
import { getJournalStorySlug } from "@/lib/site-content";
import { getSiteContent } from "@/lib/site-content-data";
import { siteAppearanceImageSlots } from "@/lib/site-appearance-config";
import { notFound } from "next/navigation";

type JournalPageProps = {
  searchParams: Promise<{ principle?: string | string[] }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return content.pages.journal.metadata;
}

export default async function JournalPage({ searchParams }: JournalPageProps) {
  const [appearance, content, params] = await Promise.all([
    getSiteAppearance(),
    getSiteContent(),
    searchParams,
  ]);
  if (!content.visibility.pages.journal) notFound();
  const copy = content.pages.journal;
  const principleSlots = siteAppearanceImageSlots.filter((slot) => slot.group === "Journal");
  const requestedPrinciple = Array.isArray(params.principle) ? params.principle[0] : params.principle;
  const selectedPrinciple = principleSlots.find((slot) => slot.id === requestedPrinciple);
  const storySizes = "(max-width: 700px) 88vw, (max-width: 980px) 42vw, 24vw";

  return (
    <main className="page-main journal-page" id="main-content">
      {!selectedPrinciple && content.visibility.sections.journal.intro ? (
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
        selectedPrinciple ? (
          <>
            <section className="journal-selection-heading">
              <SiteLink className="text-link" href="/journal">
                <ArrowLeft aria-hidden="true" size={15} /> All principles
              </SiteLink>
              <p className="eyebrow">A principle in practice</p>
              <h1>{selectedPrinciple.label}</h1>
              {content.visibility.sections.journal.intro ? <p>{copy.intro.body}</p> : null}
            </section>
            <section aria-label={`Stories about ${selectedPrinciple.label}`} className="journal-grid">
              {copy.stories.map((story, index) => story.imageId === selectedPrinciple.id ? (
                <article className="journal-card" key={`${story.slug}-${story.title}-${index}`}>
                  <SiteLink
                    aria-label={`${story.action.label}: ${story.title}`}
                    className="journal-card-link"
                    href={`/journal/${getJournalStorySlug(copy.stories, index)}`}
                  >
                    <JournalImage
                      aspectRatio={4 / 3}
                      fit="cover"
                      sizes={storySizes}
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
              ) : null)}
            </section>
            {copy.stories.every((story) => story.imageId !== selectedPrinciple.id) ? (
              <p className="journal-empty">New stories for this principle are on their way.</p>
            ) : null}
          </>
        ) : (
          <section aria-label="Journal principles" className="journal-grid journal-principles">
            {principleSlots.map((principle, index) => {
              const storyCount = copy.stories.filter((story) => story.imageId === principle.id).length;
              return (
                <article className="journal-card" key={principle.id}>
                  <SiteLink
                    aria-label={`Explore ${principle.label}`}
                    className="journal-card-link"
                    href={`/journal?principle=${principle.id}`}
                  >
                    <JournalImage
                      aspectRatio={4 / 3}
                      fit="cover"
                      sizes={storySizes}
                      src={appearance.images[principle.id]}
                    />
                    <div className="journal-card-copy">
                      <p className="eyebrow">Principle {String(index + 1).padStart(2, "0")}</p>
                      <h2>{principle.label}</h2>
                      <span className="text-link">
                        {storyCount} {storyCount === 1 ? "story" : "stories"} <ArrowUpRight aria-hidden="true" size={15} />
                      </span>
                    </div>
                  </SiteLink>
                </article>
              );
            })}
          </section>
        )
      ) : null}
    </main>
  );
}
