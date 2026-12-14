"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type CSSProperties, type FormEvent } from "react";
import {
  DEFAULT_SITE_APPEARANCE,
  siteAppearanceImageSlots,
  type SiteAppearance,
  type SiteAppearanceColors,
  type SiteAppearanceImageId,
} from "@/lib/site-appearance-config";
import { SiteBrandImage } from "@/components/site-brand-image";
import { cropPositionStyle, type CropPosition } from "@/lib/image-crop";
import { optimizeImage } from "@/lib/optimize-image";
import { SITE_BRAND_MARK } from "@/lib/site-brand";
import {
  MAX_SITE_IMAGE_BYTES,
  MAX_SITE_UPLOAD_BYTES,
  WEBP_QUALITY,
} from "@/lib/image-optimization-options";

type Props = {
  initialAppearance: SiteAppearance;
  initialCustomImageIds: SiteAppearanceImageId[];
  initialSiteName: string;
  databaseReady: boolean;
  siteNameDatabaseReady: boolean;
  imageCropSettingsReady: boolean;
  mobileHeroImageReady: boolean;
  brandAssetsReady: boolean;
};

type ApiResult = {
  error?: string;
  warning?: string;
  url?: string;
  imageCrop?: CropPosition & { imageId: SiteAppearanceImageId };
};
type Message = { error: boolean; text: string };

const editableAppearanceImageSlots: Array<(typeof siteAppearanceImageSlots)[number]> =
  siteAppearanceImageSlots.filter((slot) => slot.group !== "Journal");

const colorFields: { id: keyof SiteAppearanceColors; label: string }[] = [
  { id: "page", label: "Page background" },
  { id: "surface", label: "Section surface" },
  { id: "text", label: "Main text" },
  { id: "accent", label: "Accent" },
];

async function readResult(response: Response): Promise<ApiResult> {
  try {
    return await response.json() as ApiResult;
  } catch {
    return {};
  }
}

export function SiteAppearancePanel({
  initialAppearance,
  initialCustomImageIds,
  initialSiteName,
  databaseReady,
  siteNameDatabaseReady,
  imageCropSettingsReady,
  mobileHeroImageReady,
  brandAssetsReady,
}: Props) {
  const router = useRouter();
  const [siteName, setSiteName] = useState(initialSiteName);
  const [savedSiteName, setSavedSiteName] = useState(initialSiteName);
  const [images, setImages] = useState(initialAppearance.images);
  const [journalImageRatios, setJournalImageRatios] = useState<
    Partial<Record<SiteAppearanceImageId, number>>
  >({});
  const [imageCrops, setImageCrops] = useState(initialAppearance.imageCrops);
  const [savedImageCrops, setSavedImageCrops] = useState(initialAppearance.imageCrops);
  const [customImageIds, setCustomImageIds] = useState<Set<SiteAppearanceImageId>>(
    () => new Set(initialCustomImageIds),
  );
  const [colors, setColors] = useState(initialAppearance.colors);
  const [savedColors, setSavedColors] = useState(initialAppearance.colors);
  const [busyImageId, setBusyImageId] = useState<SiteAppearanceImageId | null>(null);
  const [savingCropId, setSavingCropId] = useState<SiteAppearanceImageId | null>(null);
  const [savingColors, setSavingColors] = useState(false);
  const [savingSiteName, setSavingSiteName] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const colorsChanged = colorFields.some(({ id }) => colors[id] !== savedColors[id]);
  const siteNameChanged = siteName.trim() !== savedSiteName;
  const imageActionBusy = busyImageId !== null || savingCropId !== null;
  const previewStyle = {
    "--appearance-preview-page": colors.page,
    "--appearance-preview-surface": colors.surface,
    "--appearance-preview-text": colors.text,
    "--appearance-preview-accent": colors.accent,
  } as CSSProperties;

  async function saveSiteName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextSiteName = siteName.trim();
    if (nextSiteName.length < 2 || nextSiteName.length > 80) {
      setMessage({ error: true, text: "The site name must be between 2 and 80 characters." });
      return;
    }

    setSavingSiteName(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/site-appearance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteName: nextSiteName }),
      });
      const result = await readResult(response);
      if (!response.ok) {
        throw new Error(result.error ?? "Could not save the site name.");
      }
      setSiteName(nextSiteName);
      setSavedSiteName(nextSiteName);
      setMessage({ error: false, text: "Site name saved and applied." });
      router.refresh();
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not save the site name.",
      });
    } finally {
      setSavingSiteName(false);
    }
  }

  async function uploadImage(imageId: SiteAppearanceImageId, event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!databaseReady) {
      setMessage({
        error: true,
        text: "Apply supabase/migrations/003_site_appearance.sql in Supabase before saving site images.",
      });
      return;
    }
    if (imageId === "homeHeroMobile" && !mobileHeroImageReady) {
      setMessage({
        error: true,
        text: "Apply supabase/migrations/011_mobile_hero_image.sql before saving the mobile homepage image.",
      });
      return;
    }
    if ((imageId === "siteLogo" || imageId === "siteIcon") && !brandAssetsReady) {
      setMessage({
        error: true,
        text: "Apply supabase/migrations/012_brand_logo_and_icon.sql before saving the site logo or icon.",
      });
      return;
    }

    if (file.size === 0 || file.size > MAX_SITE_IMAGE_BYTES) {
      setMessage({
        error: true,
        text: "Choose a JPEG, PNG, WebP or AVIF image no larger than 100 MB.",
      });
      return;
    }

    setBusyImageId(imageId);
    setMessage(null);
    try {
      const optimized = await optimizeImage(
        file,
        () => {},
        WEBP_QUALITY,
        MAX_SITE_UPLOAD_BYTES,
      );
      if (optimized.size > MAX_SITE_UPLOAD_BYTES) {
        throw new Error("This photograph could not be reduced enough to upload. Choose a smaller image.");
      }
      const formData = new FormData();
      formData.append("imageId", imageId);
      formData.append("file", optimized, `${file.name.replace(/\.[^.]+$/, "")}.webp`);
      const response = await fetch("/api/admin/site-appearance", { method: "POST", body: formData });
      const result = await readResult(response);
      const imageUrl = result.url;
      if (!response.ok || !imageUrl) {
        throw new Error(result.error ?? "Could not upload this site image.");
      }
      setImages((current) => ({
        ...current,
        [imageId]: imageUrl,
        ...(imageId === "homeHero" && !customImageIds.has("homeHeroMobile")
          ? { homeHeroMobile: imageUrl }
          : {}),
      }));
      setCustomImageIds((current) => new Set(current).add(imageId));
      setMessage({
        error: Boolean(result.warning),
        text: result.warning ?? "Site image updated.",
      });
      router.refresh();
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not upload this site image.",
      });
    } finally {
      setBusyImageId(null);
    }
  }

  function updateImageCrop(
    imageId: SiteAppearanceImageId,
    axis: keyof CropPosition,
    value: number,
  ) {
    setImageCrops((current) => ({
      ...current,
      [imageId]: { ...current[imageId], [axis]: value },
    }));
  }

  async function saveImageCrop(imageId: SiteAppearanceImageId) {
    const crop = imageCrops[imageId];
    setSavingCropId(imageId);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/site-appearance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageCrop: { imageId, ...crop } }),
      });
      const result = await readResult(response);
      if (!response.ok || !result.imageCrop) {
        throw new Error(result.error ?? "Could not save image framing.");
      }
      const savedCrop = { x: result.imageCrop.x, y: result.imageCrop.y };
      setImageCrops((current) => ({ ...current, [imageId]: savedCrop }));
      setSavedImageCrops((current) => ({ ...current, [imageId]: savedCrop }));
      setMessage({ error: false, text: "Image framing saved for the public site." });
      router.refresh();
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not save image framing.",
      });
    } finally {
      setSavingCropId(null);
    }
  }

  async function restoreImage(imageId: SiteAppearanceImageId) {
    setBusyImageId(imageId);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/site-appearance", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId }),
      });
      const result = await readResult(response);
      if (!response.ok) {
        throw new Error(result.error ?? "Could not restore the default image.");
      }
      setImages((current) => {
        const next = {
          ...current,
          [imageId]: imageId === "homeHeroMobile"
            ? current.homeHero
            : DEFAULT_SITE_APPEARANCE.images[imageId],
        };
        if (imageId === "homeHero" && !customImageIds.has("homeHeroMobile")) {
          next.homeHeroMobile = next.homeHero;
        }
        return next;
      });
      setCustomImageIds((current) => {
        const next = new Set(current);
        next.delete(imageId);
        return next;
      });
      setMessage({
        error: Boolean(result.warning),
        text: result.warning ?? "Default image restored.",
      });
      router.refresh();
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not restore the default image.",
      });
    } finally {
      setBusyImageId(null);
    }
  }

  async function saveColors() {
    setSavingColors(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/site-appearance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ colors }),
      });
      const result = await readResult(response);
      if (!response.ok) {
        throw new Error(result.error ?? "Could not save the color palette.");
      }
      setSavedColors(colors);
      setMessage({ error: false, text: "Color palette saved." });
      router.refresh();
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not save the color palette.",
      });
    } finally {
      setSavingColors(false);
    }
  }

  return (
    <section className="admin-panel site-appearance-panel" aria-labelledby="appearance-heading">
      <header className="admin-panel-header">
        <h2 id="appearance-heading">Site appearance</h2>
        <span>NAME · IMAGES · COLOR PALETTE</span>
      </header>
      <div className="admin-panel-content">
        {!databaseReady ? (
          <p className="appearance-setup-note">
            You can preview color choices here, but saving them requires{" "}
            <code>supabase/migrations/003_site_appearance.sql</code> to be applied in Supabase.
          </p>
        ) : null}
        <section className="appearance-site-name" aria-labelledby="appearance-site-name-heading">
          <div className="appearance-subheading">
            <div>
              <p className="eyebrow">01 · Identity</p>
              <h3 id="appearance-site-name-heading">Name your studio.</h3>
            </div>
            <button
              className="admin-button"
              disabled={
                !siteNameDatabaseReady ||
                !siteNameChanged ||
                savingSiteName ||
                savingColors ||
                imageActionBusy
              }
              form="site-name-form"
              type="submit"
            >
              {savingSiteName ? "Saving…" : "Save name"}
            </button>
          </div>
          {!siteNameDatabaseReady ? (
            <p className="appearance-setup-note">
              Apply <code>supabase/migrations/005_site_name.sql</code> in Supabase to edit the site name.
            </p>
          ) : null}
          <form id="site-name-form" onSubmit={saveSiteName}>
            <label htmlFor="site-name">Site name</label>
            <input
              autoComplete="organization"
              id="site-name"
              maxLength={80}
              minLength={2}
              onChange={(event) => setSiteName(event.target.value)}
              required
              value={siteName}
            />
            <p>Updates the browser title and search preview. Set your logo image below.</p>
          </form>
        </section>
        <p className="appearance-intro">
          Shape the public pages with a clear identity, your own photographs, and a considered palette.
          Uploaded images are optimized to WebP; private originals are not retained.
        </p>

        <section className="appearance-colors" aria-labelledby="appearance-colors-heading">
          <div className="appearance-subheading">
            <div>
              <p className="eyebrow">02 · The palette</p>
              <h3 id="appearance-colors-heading">Color, with intention.</h3>
            </div>
            <button
              className="admin-button"
              disabled={!databaseReady || !colorsChanged || savingColors || imageActionBusy}
              onClick={() => void saveColors()}
              type="button"
            >
              {savingColors ? "Saving…" : "Save & apply"}
            </button>
          </div>
          <div className="appearance-color-grid">
            {colorFields.map(({ id, label }) => (
              <div className="appearance-color" key={id}>
                <label htmlFor={`appearance-color-${id}`}>{label}</label>
                <span className="appearance-color-control">
                  <input
                    aria-label={`Choose ${label.toLowerCase()} color`}
                    className="appearance-color-input"
                    id={`appearance-color-${id}`}
                    onChange={(event) =>
                      setColors((current) => ({ ...current, [id]: event.target.value }))
                    }
                    disabled={savingColors || imageActionBusy}
                    type="color"
                    value={colors[id]}
                  />
                  <code>{colors[id].toUpperCase()}</code>
                </span>
              </div>
            ))}
          </div>
          <div
            aria-label="Live preview of the selected site colors"
            className="appearance-live-preview"
            style={previewStyle}
          >
            <div className="appearance-preview-bar">
              <span>
                {images.siteLogo
                  ? <SiteBrandImage className="appearance-preview-logo" src={images.siteLogo} />
                  : SITE_BRAND_MARK}
              </span>
              <small>STUDIO · PHOTOGRAPHY</small>
              <span className="appearance-preview-links">PORTFOLIO&nbsp;&nbsp; ABOUT&nbsp;&nbsp; CONTACT</span>
            </div>
            <div className="appearance-preview-copy">
              <p>PALETTE PREVIEW</p>
              <h4>Stories, held<br /><em>in good light.</em></h4>
              <span>A considered palette for the public site.</span>
              <button type="button">Begin your story ↗</button>
            </div>
            <div className="appearance-preview-surface">Section surface</div>
          </div>
        </section>

        <section className="appearance-images" aria-labelledby="appearance-images-heading">
          <div className="appearance-subheading">
            <div>
              <p className="eyebrow">03 · The photographs</p>
              <h3 id="appearance-images-heading">A picture in every place.</h3>
            </div>
            <span>JPEG · PNG · WEBP · AVIF · 100 MB MAX</span>
          </div>
          {!imageCropSettingsReady ? (
            <p className="appearance-crop-migration-note">
              Apply supabase/migrations/008_image_crop_positions.sql to save crop framing.
            </p>
          ) : null}
          {!mobileHeroImageReady && databaseReady ? (
            <p className="appearance-setup-note">
              Apply <code>supabase/migrations/011_mobile_hero_image.sql</code> to set a separate mobile homepage image.
            </p>
          ) : null}
          {!brandAssetsReady && databaseReady ? (
            <p className="appearance-setup-note">
              Apply <code>supabase/migrations/012_brand_logo_and_icon.sql</code> to configure the site logo and icon.
            </p>
          ) : null}
          {Array.from(new Set(editableAppearanceImageSlots.map((slot) => slot.group))).map((group) => (
            <div className="appearance-image-group" key={group}>
              <p className="eyebrow">{group}</p>
              <div className="appearance-image-grid">
                {editableAppearanceImageSlots
                  .filter((slot) => slot.group === group)
                  .map((slot) => {
                    const isBusy = busyImageId === slot.id;
                    const isJournalSlot = slot.group === "Journal";
                    const isBrandAsset = slot.group === "Branding";
                    const hasImage = Boolean(images[slot.id]);
                    return (
                      <article
                        className={`appearance-image-card${isJournalSlot ? " is-natural" : ""}`}
                        key={slot.id}
                      >
                        <div
                          className={`appearance-image-preview${isBrandAsset ? ` is-brand-${slot.id === "siteLogo" ? "logo" : "icon"}` : ""}`}
                          style={
                            isJournalSlot && journalImageRatios[slot.id]
                              ? { aspectRatio: journalImageRatios[slot.id] }
                              : undefined
                          }
                        >
                          {isBrandAsset && !hasImage ? (
                            <span className="appearance-brand-placeholder">{SITE_BRAND_MARK}</span>
                          ) : (
                            <Image
                              alt={`Preview of ${slot.label}`}
                              className="appearance-preview-image"
                              fill
                              onLoad={(event) => {
                                if (!isJournalSlot) return;
                                const { naturalWidth, naturalHeight } = event.currentTarget;
                                if (naturalHeight > 0) {
                                  setJournalImageRatios((current) => ({
                                    ...current,
                                    [slot.id]: naturalWidth / naturalHeight,
                                  }));
                                }
                              }}
                              sizes="(max-width: 700px) 100vw, 260px"
                              src={images[slot.id]}
                              style={{
                                objectFit: isJournalSlot || isBrandAsset ? "contain" : "cover",
                                objectPosition: isJournalSlot ? "center" : cropPositionStyle(imageCrops[slot.id]),
                              }}
                              unoptimized
                            />
                          )}
                          {isBusy ? <span className="appearance-image-loading">Saving image…</span> : null}
                        </div>
                        <div className="appearance-image-info">
                          <h4>{slot.label}</h4>
                          <span>
                            {customImageIds.has(slot.id)
                              ? "CUSTOM IMAGE"
                              : slot.id === "siteLogo"
                                ? "SVM WORDMARK"
                                : slot.id === "siteIcon"
                                  ? "SVM ICON"
                              : slot.id === "homeHeroMobile"
                                ? "FOLLOWS DESKTOP"
                                : "SAMPLE IMAGE"}
                          </span>
                          <div className="appearance-image-actions">
                            <input
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              aria-label={`Choose a replacement for ${slot.label}`}
                              className="appearance-file-input"
                              disabled={
                                imageActionBusy ||
                                savingColors ||
                                (slot.id === "homeHeroMobile" && !mobileHeroImageReady) ||
                                (isBrandAsset && !brandAssetsReady)
                              }
                              id={`appearance-file-${slot.id}`}
                              onChange={(event) => void uploadImage(slot.id, event)}
                              type="file"
                            />
                            {customImageIds.has(slot.id) ? (
                              <button
                                className="text-button"
                                disabled={imageActionBusy || savingColors}
                                onClick={() => void restoreImage(slot.id)}
                                type="button"
                              >
                                {isBrandAsset ? "Remove image" : "Restore sample"}
                              </button>
                            ) : null}
                          </div>
                        </div>
                        {isJournalSlot ? (
                          <p className="appearance-natural-image-note">
                            Full photo · original proportions
                          </p>
                        ) : isBrandAsset ? (
                          <p className="appearance-natural-image-note">
                            {slot.id === "siteIcon"
                              ? "A square transparent PNG or WebP works best for browser tabs and bookmarks."
                              : "A transparent PNG or WebP works best. This logo appears across the site and studio."}
                          </p>
                        ) : (
                          <details className="appearance-crop-editor">
                            <summary>Adjust crop</summary>
                            <div className="appearance-crop-controls">
                              <label>
                                Horizontal <output>{imageCrops[slot.id].x}%</output>
                                <input
                                  aria-label={`${slot.label} horizontal crop`}
                                  max={100}
                                  min={0}
                                  onChange={(event) =>
                                    updateImageCrop(slot.id, "x", Number(event.target.value))
                                  }
                                  type="range"
                                  value={imageCrops[slot.id].x}
                                />
                              </label>
                              <label>
                                Vertical <output>{imageCrops[slot.id].y}%</output>
                                <input
                                  aria-label={`${slot.label} vertical crop`}
                                  max={100}
                                  min={0}
                                  onChange={(event) =>
                                    updateImageCrop(slot.id, "y", Number(event.target.value))
                                  }
                                  type="range"
                                  value={imageCrops[slot.id].y}
                                />
                              </label>
                              <button
                                className="text-button"
                                disabled={
                                  imageActionBusy ||
                                  (imageCrops[slot.id].x === 50 && imageCrops[slot.id].y === 50)
                                }
                                onClick={() =>
                                  setImageCrops((current) => ({
                                    ...current,
                                    [slot.id]: { x: 50, y: 50 },
                                  }))
                                }
                                type="button"
                              >
                                Center crop
                              </button>
                              <button
                                className="text-button"
                                disabled={
                                  !imageCropSettingsReady ||
                                  (slot.id === "homeHeroMobile" && !mobileHeroImageReady) ||
                                  imageActionBusy ||
                                  savingColors ||
                                  savingSiteName ||
                                  (imageCrops[slot.id].x === savedImageCrops[slot.id].x &&
                                    imageCrops[slot.id].y === savedImageCrops[slot.id].y)
                                }
                                onClick={() => void saveImageCrop(slot.id)}
                                type="button"
                              >
                                {savingCropId === slot.id ? "Saving…" : "Save framing"}
                              </button>
                            </div>
                          </details>
                        )}
                      </article>
                    );
                  })}
              </div>
            </div>
          ))}
        </section>
        {message ? (
          <p
            className={`admin-message${message.error ? " is-error" : ""}`}
            role={message.error ? "alert" : "status"}
          >
            {message.text}
          </p>
        ) : null}
      </div>
    </section>
  );
}
