"use client";

import Image from "next/image";
import { useState } from "react";
import { ImmersiveImageViewer } from "@/components/immersive-image-viewer";
import { cropPositionStyle } from "@/lib/image-crop";
import type { PortfolioProject } from "@/lib/site";

export function ProjectGallery({ project }: { project: PortfolioProject }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const viewerImages = project.images.map((image) => ({
    ...image,
    projectTitle: project.title,
    location: project.location,
  }));

  return (
    <>
      <div className={`project-gallery layout-${project.layoutVariant}`}>
        {project.images.map((image, index) => (
          <button
            aria-label={`View ${image.alt}`}
            className={`project-gallery-image project-gallery-image-${index + 1}`}
            key={image.src}
            onClick={() => setActiveIndex(index)}
            type="button"
          >
            <Image
              alt={image.alt}
              fill
              priority={index === 0}
              sizes="(max-width: 760px) 100vw, 80vw"
              src={image.src}
              style={{ objectPosition: cropPositionStyle(image.cropPosition) }}
            />
            {image.caption ? <span className="project-gallery-caption">{image.caption}</span> : null}
          </button>
        ))}
      </div>
      <ImmersiveImageViewer
        activeIndex={activeIndex}
        images={viewerImages}
        onClose={() => setActiveIndex(null)}
        onIndexChange={setActiveIndex}
        title={project.title}
      />
    </>
  );
}
