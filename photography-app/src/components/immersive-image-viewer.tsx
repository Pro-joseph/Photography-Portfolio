"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Maximize, Minus, Plus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PortfolioImage } from "@/lib/site";
import type { SiteContent } from "@/lib/site-content";

type ViewerImage = PortfolioImage & { projectTitle?: string; location?: string };

type ImmersiveImageViewerProps = {
  images: ViewerImage[];
  activeIndex: number | null;
  content: SiteContent["viewer"];
  title?: string;
  onClose: () => void;
  onIndexChange: (index: number) => void;
};

function touchDistance(
  touches: {
    length: number;
    item(index: number): { clientX: number; clientY: number } | null;
  },
) {
  if (touches.length < 2) return 0;
  const first = touches.item(0);
  const second = touches.item(1);
  if (!first || !second) return 0;
  return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
}

export function ImmersiveImageViewer({
  images,
  activeIndex,
  content,
  title,
  onClose,
  onIndexChange,
}: ImmersiveImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number; distance: number } | null>(null);
  const activeImage = activeIndex === null ? null : images[activeIndex];
  const count = images.length;

  const showPrevious = useCallback(() => {
    if (count > 0) {
      setScale(1);
      setControlsVisible(true);
      onIndexChange(((activeIndex ?? 0) - 1 + count) % count);
    }
  }, [activeIndex, count, onIndexChange]);

  const showNext = useCallback(() => {
    if (count > 0) {
      setScale(1);
      setControlsVisible(true);
      onIndexChange(((activeIndex ?? 0) + 1) % count);
    }
  }, [activeIndex, count, onIndexChange]);

  const closeViewer = useCallback(() => {
    setScale(1);
    if (document.fullscreenElement === dialogRef.current) {
      void document.exitFullscreen().catch((error: unknown) => {
        console.error("Could not exit fullscreen viewer mode.", error);
      });
    }
    onClose();
  }, [onClose]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (dialogRef.current?.requestFullscreen) {
        await dialogRef.current.requestFullscreen();
      } else {
        setFullscreenError(content.fullscreenUnavailable);
      }
    } catch (error) {
      console.error("Could not change fullscreen viewer mode.", error);
      setFullscreenError(content.fullscreenError);
    }
  }, [content.fullscreenError, content.fullscreenUnavailable]);

  useEffect(() => {
    if (activeIndex === null) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeViewer();
      if (event.key === "ArrowRight") {
        event.preventDefault();
        showNext();
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showPrevious();
      }
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        void toggleFullscreen();
      }
      if (event.key === "+" || event.key === "=") setScale((value) => Math.min(3, value + 0.25));
      if (event.key === "-") setScale((value) => Math.max(1, value - 0.25));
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
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      previousFocus?.focus();
    };
  }, [activeIndex, closeViewer, showNext, showPrevious, toggleFullscreen]);

  useEffect(() => {
    if (activeIndex === null || count < 2) return;
    const preload = new window.Image();
    preload.src = images[(activeIndex + 1) % count].src;
  }, [activeIndex, count, images]);

  if (!activeImage) return null;

  return (
    <div
      aria-label={title ? `${title} ${content.title.toLowerCase()}` : content.title}
      aria-modal="true"
      className={`immersive-viewer${controlsVisible ? " controls-visible" : " controls-hidden"}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeViewer();
      }}
      ref={dialogRef}
      role="dialog"
    >
      <button
        aria-label={content.closeLabel}
        className="viewer-button viewer-close"
        onClick={closeViewer}
        ref={closeRef}
        type="button"
      >
        <X aria-hidden="true" size={20} />
      </button>
      <div
        aria-label={content.photographLabel}
        className="viewer-stage"
        onClick={() => setControlsVisible((visible) => !visible)}
        onDoubleClick={() => setScale((value) => value === 1 ? 2 : 1)}
        onTouchStart={(event) => {
          const firstTouch = event.touches[0];
          if (!firstTouch) return;
          touchStart.current = {
            x: firstTouch.clientX,
            y: firstTouch.clientY,
            distance: touchDistance(event.touches),
          };
        }}
        onTouchMove={(event) => {
          const start = touchStart.current;
          if (!start || event.touches.length < 2) return;
          event.preventDefault();
          const distance = touchDistance(event.touches);
          if (start.distance > 0 && distance > 0) {
            setScale((value) =>
              Math.max(1, Math.min(3, value + (distance - start.distance) / 280)),
            );
            touchStart.current = {
              ...start,
              distance,
            };
          }
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          const end = event.changedTouches[0];
          touchStart.current = null;
          if (!start || !end || scale > 1.05) return;
          const deltaX = end.clientX - start.x;
          const deltaY = end.clientY - start.y;
          if (Math.abs(deltaX) > 55 && Math.abs(deltaX) > Math.abs(deltaY)) {
            if (deltaX < 0) showNext();
            else showPrevious();
          }
        }}
      >
        <Image
          alt={activeImage.alt}
          className="viewer-image"
          draggable={false}
          fill
          priority
          sizes="100vw"
          src={activeImage.src}
          style={{ transform: `scale(${scale})` }}
        />
        <span aria-live="polite" className="sr-only">
          {content.countAnnouncement
            .replace("{current}", String((activeIndex ?? 0) + 1))
            .replace("{count}", String(count))}
        </span>
      </div>
      <div className="viewer-controls">
        <button
          aria-label={content.previousLabel}
          className="viewer-button viewer-previous"
          onClick={showPrevious}
          type="button"
        >
          <ArrowLeft aria-hidden="true" size={20} />
        </button>
        <div className="viewer-caption">
          <span className="viewer-title">{activeImage.projectTitle ?? title ?? activeImage.alt}</span>
          {activeImage.caption ? <span>{activeImage.caption}</span> : null}
          {activeImage.location ? <span>{activeImage.location}</span> : null}
          <span className="viewer-count">
            {String((activeIndex ?? 0) + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
        </div>
        <button
          aria-label={content.nextLabel}
          className="viewer-button viewer-next"
          onClick={showNext}
          type="button"
        >
          <ArrowRight aria-hidden="true" size={20} />
        </button>
      </div>
      <div className="viewer-tools">
        <button
          aria-label={content.zoomOutLabel}
          className="viewer-button"
          disabled={scale <= 1}
          onClick={() => setScale((value) => Math.max(1, value - 0.25))}
          type="button"
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <button
          aria-label={content.zoomInLabel}
          className="viewer-button"
          disabled={scale >= 3}
          onClick={() => setScale((value) => Math.min(3, value + 0.25))}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
        </button>
        <button
          aria-label={isFullscreen ? content.exitFullscreenLabel : content.fullscreenLabel}
          className="viewer-button"
          onClick={() => void toggleFullscreen()}
          type="button"
        >
          <Maximize aria-hidden="true" size={16} />
        </button>
      </div>
      {fullscreenError ? (
        <p aria-live="polite" className="viewer-error">{fullscreenError}</p>
      ) : null}
    </div>
  );
}
