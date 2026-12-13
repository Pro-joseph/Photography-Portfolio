import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { JournalPrincipleGallery } from "@/components/journal-principle-gallery";
import { JournalImage } from "@/components/journal-image";
import { SiteLink } from "@/components/site-link";
import { getSiteAppearance } from "@/lib/site-appearance";
import {
  getJournalStoryImageUrlMap,
  getSiteContent,
} from "@/lib/site-content-data";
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
  const selectedStories = selectedPrinciple
    ? copy.stories.filter((story) => story.imageId === selectedPrinciple.id)
    : [];
  const storyImageUrls = selectedPrinciple && content.visibility.sections.journal.stories
    ? await getJournalStoryImageUrlMap(selectedStories)
    : new Map<string, string>();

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
            <JournalPrincipleGallery
              principleTitle={selectedPrinciple.label}
              stories={selectedStories.map((story) => ({
                title: story.title,
                category: story.category,
                date: story.date,
                src: story.imagePath
                  ? storyImageUrls.get(story.imagePath) ?? appearance.images[story.imageId]
                  : appearance.images[story.imageId],
              }))}
              viewerContent={content.viewer}
            />
            {selectedStories.length === 0 ? (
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
