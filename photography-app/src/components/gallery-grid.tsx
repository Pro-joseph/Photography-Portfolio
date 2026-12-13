"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useMemo, useState } from "react";
import { ImmersiveImageViewer } from "@/components/immersive-image-viewer";
import { SiteLink } from "@/components/site-link";
import { cropPositionStyle } from "@/lib/image-crop";
import { categories, type PortfolioProject } from "@/lib/site";
import type { SiteContent } from "@/lib/site-content";

export function GalleryGrid({
  projects,
  content,
  viewerContent,
}: {
  projects: PortfolioProject[];
  content: SiteContent["pages"]["portfolio"];
  viewerContent: SiteContent["viewer"];
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All work");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const visibleProjects = useMemo(
    () => projects.filter(
      (project) => selectedCategory === "All work" || project.category === selectedCategory,
    ),
    [projects, selectedCategory],
  );
  const projectOffsets = visibleProjects.map((_, index) =>
    visibleProjects
      .slice(0, index)
      .reduce((count, project) => count + project.images.length, 0),
  );
  const visibleImages = useMemo(
    () =>
      visibleProjects.flatMap((project) =>
        project.images.map((image) => ({
          ...image,
          projectTitle: project.title,
          location: project.location,
        })),
      ),
    [visibleProjects],
  );

  const photoCount = visibleImages.length;

  return (
    <>
      <div className="filter-row" aria-label={content.filterAriaLabel}>
        {categories.map((category) => (
          <button
            aria-pressed={selectedCategory === category}
            className={`filter-chip${selectedCategory === category ? " is-active" : ""}`}
            key={category}
            onClick={() => {
              setSelectedCategory(category);
              setActiveIndex(null);
            }}
            type="button"
          >
            {content.categoryLabels[category]}
          </button>
        ))}
        <span className="filter-count">{photoCount} {content.photoCountLabel}</span>
      </div>

      {visibleProjects.length > 0 ? (
        <div className="editorial-project-list">
          {visibleProjects.map((project, projectIndex) => {
            const firstIndex = projectOffsets[projectIndex] ?? 0;
            return (
              <section className="editorial-project" key={project.id}>
                <header className="editorial-project-heading">
                  <div>
                    <p className="eyebrow">{project.category} · {project.location}</p>
                    <h2>{project.title}</h2>
                  </div>
                  <SiteLink className="text-link" href={`/portfolio/${project.slug}`}>
                    {content.viewStoryLabel} <ArrowUpRight aria-hidden="true" size={15} />
                  </SiteLink>
                </header>
                <div className={`editorial-grid layout-${project.layoutVariant}`}>
                  {project.images.map((image, index) => (
                    <button
                      aria-label={content.viewImageLabel
                        .replace("{alt}", image.alt)
                        .replace("{title}", project.title)}
                      className={`editorial-image editorial-image-${index + 1}`}
                      key={`${project.id}-${image.src}`}
                      onClick={() => setActiveIndex(firstIndex + index)}
                      type="button"
                    >
                      <Image
                        alt={image.alt}
                        fill
                        priority={firstIndex + index < 2}
                        sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 40vw"
                        src={image.src}
                        style={{ objectPosition: cropPositionStyle(image.cropPosition) }}
                      />
                      <span className="editorial-image-caption">
                        <span>{project.title}</span>
                        <span>{image.caption ?? project.location}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div aria-live="polite" className="gallery-empty-state">
          <p className="eyebrow">
            {selectedCategory === "All work"
              ? content.empty.eyebrow
              : content.categoryLabels[selectedCategory]}
          </p>
          <h2>
            {selectedCategory === "All work"
              ? content.empty.allTitle
              : content.empty.categoryTitle}
          </h2>
          <p>
            {selectedCategory === "All work"
              ? content.empty.allBody
              : content.empty.categoryBody}
          </p>
          {selectedCategory === "All work" ? (
            <SiteLink className="text-link" href={content.empty.startAction.href}>
              {content.empty.startAction.label} <ArrowUpRight aria-hidden="true" size={16} />
            </SiteLink>
          ) : (
            <button
              className="text-link"
              onClick={() => setSelectedCategory("All work")}
              type="button"
            >
              {content.empty.allAction} <ArrowUpRight aria-hidden="true" size={16} />
            </button>
          )}
        </div>
      )}

      <ImmersiveImageViewer
        activeIndex={activeIndex}
        images={visibleImages}
        content={viewerContent}
        onClose={() => setActiveIndex(null)}
        onIndexChange={setActiveIndex}
      />
    </>
  );
}
