"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { categories, type PortfolioImage, type PortfolioProject } from "@/lib/site";

type GalleryImage = PortfolioImage & {
  projectTitle: string;
  category: string;
  location: string;
  shape: "portrait" | "landscape" | "square";
};

function flattenProjects(projects: PortfolioProject[]): GalleryImage[] {
  return projects.flatMap((project, projectIndex) =>
    project.images.map((image, imageIndex) => ({
      ...image,
      projectTitle: project.title,
      category: project.category,
      location: project.location,
      shape:
        imageIndex === 1 && projectIndex % 2 === 0
          ? "landscape"
          : imageIndex === 2 && projectIndex % 2 === 1
            ? "square"
            : "portrait",
    })),
  );
}

export function GalleryGrid({ projects }: { projects: PortfolioProject[] }) {
  const images = flattenProjects(projects);
  const [selectedCategory, setSelectedCategory] = useState<string>("All work");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const visibleImages = images.filter(
    (image) => selectedCategory === "All work" || image.category === selectedCategory,
  );
  const activeImage = activeIndex === null ? null : visibleImages[activeIndex];

  const closeLightbox = useCallback(() => setActiveIndex(null), [setActiveIndex]);

  useEffect(() => {
    if (activeIndex === null) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowRight") {
        setActiveIndex((index) =>
          index === null ? null : (index + 1) % visibleImages.length,
        );
      }
      if (event.key === "ArrowLeft") {
        setActiveIndex((index) =>
          index === null ? null : (index - 1 + visibleImages.length) % visibleImages.length,
        );
      }
      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLButtonElement>(
          "button:not([disabled])",
        );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [activeIndex, closeLightbox, visibleImages.length]);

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
        <span className="filter-count">{visibleImages.length} photographs</span>
      </div>

      <div className="gallery-grid">
        {visibleImages.map((image, index) => (
          <button
            aria-label={`View ${image.alt}`}
            className={`gallery-tile ${image.shape}`}
            key={`${image.projectTitle}-${image.src}`}
            onClick={() => setActiveIndex(index)}
            type="button"
          >
            <Image
              alt={image.alt}
              fill
              priority={index === 0}
              sizes="(max-width: 680px) 100vw, (max-width: 1000px) 50vw, 33vw"
              src={image.src}
            />
            <span className="tile-caption">
              <span>{image.projectTitle}</span>
              <span>{image.location}</span>
            </span>
          </button>
        ))}
      </div>

      {activeImage ? (
        <div
          aria-label="Photograph viewer"
          aria-modal="true"
          className="lightbox"
          ref={dialogRef}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeLightbox();
          }}
          role="dialog"
        >
          <button
            aria-label="Close photograph viewer"
            className="lightbox-close"
            onClick={closeLightbox}
            ref={closeRef}
            type="button"
          >
            <X size={22} />
          </button>
          <button
            aria-label="Previous photograph"
            className="lightbox-arrow previous"
            onClick={() =>
              setActiveIndex((index) =>
                index === null ? null : (index - 1 + visibleImages.length) % visibleImages.length,
              )
            }
            type="button"
          >
            <ArrowLeft />
          </button>
          <div
            className="lightbox-photo"
            onTouchStart={(event) => {
              touchStartX.current = event.changedTouches[0]?.clientX ?? null;
            }}
            onTouchEnd={(event) => {
              const startX = touchStartX.current;
              const endX = event.changedTouches[0]?.clientX;
              touchStartX.current = null;
              if (startX === null || endX === undefined || Math.abs(endX - startX) < 55) return;
              setActiveIndex((index) => {
                if (index === null) return null;
                return endX < startX
                  ? (index + 1) % visibleImages.length
                  : (index - 1 + visibleImages.length) % visibleImages.length;
              });
            }}
          >
            <Image alt={activeImage.alt} fill priority sizes="90vw" src={activeImage.src} />
          </div>
          <div className="lightbox-caption">
            <span>{activeImage.projectTitle} · {activeImage.location}</span>
            <span>{(activeIndex ?? 0) + 1} / {visibleImages.length}</span>
          </div>
          <button
            aria-label="Next photograph"
            className="lightbox-arrow next"
            onClick={() =>
              setActiveIndex((index) =>
                index === null ? null : (index + 1) % visibleImages.length,
              )
            }
            type="button"
          >
            <ArrowRight />
          </button>
        </div>
      ) : null}
    </>
  );
}
