"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useMemo, useState } from "react";
import { ImmersiveImageViewer } from "@/components/immersive-image-viewer";
import { cropPositionStyle } from "@/lib/image-crop";
import { categories, type PortfolioProject } from "@/lib/site";

export function GalleryGrid({ projects }: { projects: PortfolioProject[] }) {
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
      <div className="filter-row" aria-label="Filter portfolio by category">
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
            {category}
          </button>
        ))}
        <span className="filter-count">{photoCount} photographs</span>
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
                  <Link className="text-link" href={`/portfolio/${project.slug}`}>
                    View story <ArrowUpRight aria-hidden="true" size={15} />
                  </Link>
                </header>
                <div className={`editorial-grid layout-${project.layoutVariant}`}>
                  {project.images.map((image, index) => (
                    <button
                      aria-label={`View ${image.alt} from ${project.title}`}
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
            {selectedCategory === "All work" ? "A note from the studio" : selectedCategory}
          </p>
          <h2>
            {selectedCategory === "All work"
              ? "The gallery is taking shape."
              : "This collection is growing."}
          </h2>
          <p>
            {selectedCategory === "All work"
              ? "New photographs are being gathered here. Let's start planning the one you want to tell."
              : "There aren't any photographs in this collection just yet. Explore all work or start a conversation."}
          </p>
          {selectedCategory === "All work" ? (
            <Link className="text-link" href="/contact">
              Start a conversation <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          ) : (
            <button
              className="text-link"
              onClick={() => setSelectedCategory("All work")}
              type="button"
            >
              View all work <ArrowUpRight aria-hidden="true" size={16} />
            </button>
          )}
        </div>
      )}

      <ImmersiveImageViewer
        activeIndex={activeIndex}
        images={visibleImages}
        onClose={() => setActiveIndex(null)}
        onIndexChange={setActiveIndex}
      />
    </>
  );
}
