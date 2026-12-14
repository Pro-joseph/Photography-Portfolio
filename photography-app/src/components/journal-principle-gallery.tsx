"use client";

import { useState } from "react";
import { ImmersiveImageViewer } from "@/components/immersive-image-viewer";
import { JournalImage } from "@/components/journal-image";
import type { SiteContent } from "@/lib/site-content";

type JournalGalleryImage = {
  alt: string;
  src: string;
};

export function JournalPrincipleGallery({
  stories,
  principleTitle,
  viewerContent,
}: {
  stories: JournalGalleryImage[];
  principleTitle: string;
  viewerContent: SiteContent["viewer"];
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  return (
    <>
      <section aria-label={`Images for ${principleTitle}`} className="journal-grid journal-story-gallery">
        {stories.map((image, index) => (
          <article className="journal-card" key={`${image.src}-${index}`}>
            <button
              aria-label={viewerContent.openImageLabel.replace("{alt}", image.alt)}
              className="journal-image-trigger"
              onClick={() => setActiveIndex(index)}
              type="button"
            >
              <JournalImage
                alt={image.alt}
                aspectRatio={4 / 3}
                fit="cover"
                sizes="(max-width: 700px) 88vw, (max-width: 980px) 42vw, 24vw"
                src={image.src}
              />
            </button>
          </article>
        ))}
      </section>
      <ImmersiveImageViewer
        activeIndex={activeIndex}
        images={stories}
        content={viewerContent}
        onClose={() => setActiveIndex(null)}
        onIndexChange={setActiveIndex}
        title={principleTitle}
      />
    </>
  );
}
