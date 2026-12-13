"use client";

import { ArrowUpRight } from "lucide-react";
import { useMemo, useState } from "react";
import { ImmersiveImageViewer } from "@/components/immersive-image-viewer";
import { JournalImage } from "@/components/journal-image";
import type { SiteContent } from "@/lib/site-content";

type JournalGalleryStory = {
  title: string;
  category: string;
  date: string;
  src: string;
};

export function JournalPrincipleGallery({
  stories,
  principleTitle,
  viewerContent,
}: {
  stories: JournalGalleryStory[];
  principleTitle: string;
  viewerContent: SiteContent["viewer"];
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const viewerImages = useMemo(
    () => stories.map((story) => ({
      src: story.src,
      alt: story.title,
      caption: `${story.category} · ${story.date}`,
      projectTitle: story.title,
    })),
    [stories],
  );

  return (
    <>
      <section aria-label={`Stories about ${principleTitle}`} className="journal-grid journal-story-gallery">
        {stories.map((story, index) => (
          <article className="journal-card" key={`${story.title}-${story.date}-${index}`}>
            <button
              aria-label={viewerContent.openImageLabel.replace("{alt}", story.title)}
              className="journal-card-link journal-story-tile"
              onClick={() => setActiveIndex(index)}
              type="button"
            >
              <JournalImage
                aspectRatio={4 / 3}
                fit="cover"
                sizes="(max-width: 700px) 88vw, (max-width: 980px) 42vw, 24vw"
                src={story.src}
              />
              <div className="journal-card-copy">
                <p className="eyebrow">{story.category} · {story.date}</p>
                <h2>{story.title}</h2>
                <span className="text-link">
                  Open in viewer <ArrowUpRight aria-hidden="true" size={15} />
                </span>
              </div>
            </button>
          </article>
        ))}
      </section>
      <ImmersiveImageViewer
        activeIndex={activeIndex}
        images={viewerImages}
        content={viewerContent}
        onClose={() => setActiveIndex(null)}
        onIndexChange={setActiveIndex}
        title={principleTitle}
      />
    </>
  );
}
