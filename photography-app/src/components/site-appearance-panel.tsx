"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, Upload, X } from "lucide-react";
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
type AppearanceTab = "brand" | "palette" | "photographs";

const editableAppearanceImageSlots: Array<(typeof siteAppearanceImageSlots)[number]> =
  siteAppearanceImageSlots.filter((slot) => slot.group !== "Journal");

const brandSlots = editableAppearanceImageSlots.filter((slot) => slot.group === "Branding");
const photoSlots = editableAppearanceImageSlots.filter((slot) => slot.group !== "Branding");
const photoGroups = Array.from(new Set(photoSlots.map((slot) => slot.group)));

const colorFields: { id: keyof SiteAppearanceColors; label: string; hint: string }[] = [
  { id: "page", label: "Page background", hint: "Primary canvas behind pages" },
  { id: "surface", label: "Section surface", hint: "Cards, alternating bands" },
  { id: "text", label: "Main text", hint: "Headings and body copy" },
  { id: "accent", label: "Accent", hint: "Highlights, borders, CTAs" },
];

async function readResult(response: Response): Promise<ApiResult> {
  try {
    return (await response.json()) as ApiResult;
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
  const [activeTab, setActiveTab] = useState<AppearanceTab>("brand");
  const [photoFilter, setPhotoFilter] = useState<string>("All");
  const [siteName, setSiteName] = useState(initialSiteName);
  const [savedSiteName, setSavedSiteName] = useState(initialSiteName);
  const [images, setImages] = useState(initialAppearance.images);
  const [imageCrops, setImageCrops] = useState(initialAppearance.imageCrops);
  const [savedImageCrops, setSavedImageCrops] = useState(initialAppearance.imageCrops);
  const [customImageIds, setCustomImageIds] = useState<Set<SiteAppearanceImageId>>(
    () => new Set(initialCustomImageIds),
  );
  const [colors, setColors] = useState(initialAppearance.colors);
  const [savedColors, setSavedColors] = useState(initialAppearance.colors);
  const [busyImageId, setBusyImageId] = useState<SiteAppearanceImageId | null>(null);
  const [savingCropId, setSavingCropId] = useState<SiteAppearanceImageId | null>(null);
  const [openCropId, setOpenCropId] = useState<SiteAppearanceImageId | null>(null);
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
          [imageId]:
            imageId === "homeHeroMobile"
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

  function renderSlotCard(slot: (typeof siteAppearanceImageSlots)[number]) {
    const isBusy = busyImageId === slot.id;
    const isBrandAsset = slot.group === "Branding";
    const hasImage = Boolean(images[slot.id]);
    const isCropOpen = openCropId === slot.id;
    const cropChanged =
      imageCrops[slot.id].x !== savedImageCrops[slot.id].x ||
      imageCrops[slot.id].y !== savedImageCrops[slot.id].y;

    return (
      <article className="studio-card appearance-slot-card" key={slot.id}>
        <div
          className={`appearance-slot-preview${isBrandAsset ? ` is-brand-${slot.id === "siteLogo" ? "logo" : "icon"}` : ""}`}
        >
          {isBrandAsset && !hasImage ? (
            <span className="appearance-brand-placeholder">{SITE_BRAND_MARK}</span>
          ) : (
            <Image
              alt={`Preview of ${slot.label}`}
              className="appearance-slot-img"
              fill
              sizes="(max-width: 700px) 100vw, 320px"
              src={images[slot.id]}
              style={{
                objectFit: isBrandAsset ? "contain" : "cover",
                objectPosition: isBrandAsset ? "center" : cropPositionStyle(imageCrops[slot.id]),
              }}
              unoptimized
            />
          )}
          {isBusy ? <span className="appearance-image-loading">Optimizing &amp; saving…</span> : null}
        </div>

        <div className="appearance-slot-body">
          <div className="appearance-slot-head">
            <div>
              <h4>{slot.label}</h4>
              <span className="studio-badge">
                {customImageIds.has(slot.id)
                  ? "Custom"
                  : slot.id === "siteLogo"
                    ? "Default wordmark"
                    : slot.id === "siteIcon"
                      ? "Default monogram"
                      : slot.id === "homeHeroMobile"
                        ? "Follows desktop"
                        : "Sample"}
              </span>
            </div>
          </div>

          {isBrandAsset ? (
            <p className="appearance-slot-note">
              {slot.id === "siteIcon"
                ? "Square transparent PNG or WebP works best for browser tabs and bookmarks."
                : "Transparent PNG or WebP works best. Shown in the public header, footer, and studio."}
            </p>
          ) : null}

          <div className="appearance-slot-actions">
            <label className="studio-btn studio-btn-secondary studio-btn-sm studio-file-btn">
              <Upload aria-hidden="true" size={13} />
              {customImageIds.has(slot.id) ? "Replace" : "Upload"}
              <input
                accept="image/jpeg,image/png,image/webp,image/avif"
                aria-label={`Choose a replacement for ${slot.label}`}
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
            </label>

            {!isBrandAsset ? (
              <button
                aria-expanded={isCropOpen}
                className={`studio-btn studio-btn-sm${isCropOpen ? " studio-btn-active" : " studio-btn-ghost"}`}
                onClick={() => setOpenCropId(isCropOpen ? null : slot.id)}
                type="button"
              >
                <SlidersHorizontal aria-hidden="true" size={13} />
                Framing
              </button>
            ) : null}

            {customImageIds.has(slot.id) ? (
              <button
                className="studio-link-btn"
                disabled={imageActionBusy || savingColors}
                onClick={() => void restoreImage(slot.id)}
                type="button"
              >
                {isBrandAsset ? "Remove" : "Reset"}
              </button>
            ) : null}
          </div>

          {!isBrandAsset && isCropOpen ? (
            <div className="appearance-crop-panel">
              <div className="studio-range-field">
                <label>
                  <span>Horizontal</span>
                  <output>{imageCrops[slot.id].x}%</output>
                </label>
                <input
                  aria-label={`${slot.label} horizontal crop`}
                  max={100}
                  min={0}
                  onChange={(event) => updateImageCrop(slot.id, "x", Number(event.target.value))}
                  type="range"
                  value={imageCrops[slot.id].x}
                />
              </div>
              <div className="studio-range-field">
                <label>
                  <span>Vertical</span>
                  <output>{imageCrops[slot.id].y}%</output>
                </label>
                <input
                  aria-label={`${slot.label} vertical crop`}
                  max={100}
                  min={0}
                  onChange={(event) => updateImageCrop(slot.id, "y", Number(event.target.value))}
                  type="range"
                  value={imageCrops[slot.id].y}
                />
              </div>
              <div className="studio-inline-actions">
                <button
                  className="studio-btn studio-btn-ghost studio-btn-sm"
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
                  Center
                </button>
                <button
                  className="studio-btn studio-btn-primary studio-btn-sm"
                  disabled={
                    !imageCropSettingsReady ||
                    (slot.id === "homeHeroMobile" && !mobileHeroImageReady) ||
                    imageActionBusy ||
                    savingColors ||
                    savingSiteName ||
                    !cropChanged
                  }
                  onClick={() => void saveImageCrop(slot.id)}
                  type="button"
                >
                  {savingCropId === slot.id ? "Saving…" : "Save framing"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </article>
    );
  }

  const visiblePhotoGroups =
    photoFilter === "All" ? photoGroups : photoGroups.filter((group) => group === photoFilter);

  return (
    <div className="studio-section-page">
      <header className="studio-stage-header">
        <div className="studio-stage-title">
          <div className="studio-stage-eyebrow">
            <span>Site appearance</span>
          </div>
          <h1>Identity, palette &amp; imagery</h1>
          <p className="studio-subtitle">
            Uploaded images convert to WebP automatically; private originals are not stored for site chrome.
          </p>
        </div>
      </header>

      {!databaseReady ? (
        <div className="studio-alert is-warning">
          <span>
            You can preview colors here, but saving requires{" "}
            <code>supabase/migrations/003_site_appearance.sql</code> in Supabase.
          </span>
        </div>
      ) : null}

      {message ? (
        <div
          className={`studio-alert${message.error ? " is-error" : " is-success"}`}
          role={message.error ? "alert" : "status"}
        >
          <span>{message.text}</span>
          <button
            aria-label="Dismiss message"
            className="studio-icon-btn"
            onClick={() => setMessage(null)}
            type="button"
          >
            <X aria-hidden="true" size={14} />
          </button>
        </div>
      ) : null}

      <div aria-label="Appearance sections" className="studio-subtabs" role="tablist">
        <button
          aria-selected={activeTab === "brand"}
          className={`studio-subtab${activeTab === "brand" ? " is-active" : ""}`}
          onClick={() => setActiveTab("brand")}
          role="tab"
          type="button"
        >
          Identity &amp; Brand
        </button>
        <button
          aria-selected={activeTab === "palette"}
          className={`studio-subtab${activeTab === "palette" ? " is-active" : ""}`}
          onClick={() => setActiveTab("palette")}
          role="tab"
          type="button"
        >
          Color Palette
          {colorsChanged ? <small className="is-accent">Unsaved</small> : null}
        </button>
        <button
          aria-selected={activeTab === "photographs"}
          className={`studio-subtab${activeTab === "photographs" ? " is-active" : ""}`}
          onClick={() => setActiveTab("photographs")}
          role="tab"
          type="button"
        >
          Page Photographs
          <small>{photoSlots.length}</small>
        </button>
      </div>

      {activeTab === "brand" ? (
        <div className="studio-appearance-stack">
          <section aria-labelledby="appearance-site-name-heading" className="studio-card studio-card-padded">
            <div className="studio-card-header">
              <div>
                <h2 id="appearance-site-name-heading">Studio name</h2>
                <p>Updates browser titles, metadata, and search previews across the public site.</p>
              </div>
              <button
                className="studio-btn studio-btn-primary"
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
              <p className="studio-inline-note">
                Apply <code>supabase/migrations/005_site_name.sql</code> in Supabase to edit the site name.
              </p>
            ) : null}

            <form className="studio-field" id="site-name-form" onSubmit={saveSiteName}>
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
            </form>
          </section>

          <section aria-labelledby="appearance-brand-assets-heading" className="studio-brand-section">
            <div className="studio-section-heading">
              <h2 id="appearance-brand-assets-heading">Logo &amp; browser icon</h2>
              <p>Upload custom branding marks or keep the default monogram.</p>
            </div>
            {!brandAssetsReady && databaseReady ? (
              <div className="studio-alert is-warning">
                <span>
                  Apply <code>supabase/migrations/012_brand_logo_and_icon.sql</code> to configure the site logo and icon.
                </span>
              </div>
            ) : null}
            <div className="appearance-brand-grid">
              {brandSlots.map((slot) => renderSlotCard(slot))}
            </div>
          </section>
        </div>
      ) : null}

      {activeTab === "palette" ? (
        <section aria-labelledby="appearance-colors-heading" className="studio-card studio-card-padded">
          <div className="studio-card-header">
            <div>
              <h2 id="appearance-colors-heading">Public color palette</h2>
              <p>Adjust canvas, surface, text, and accent tones with live contrast preview.</p>
            </div>
            <button
              className="studio-btn studio-btn-primary"
              disabled={!databaseReady || !colorsChanged || savingColors || imageActionBusy}
              onClick={() => void saveColors()}
              type="button"
            >
              {savingColors ? "Saving…" : "Save & apply"}
            </button>
          </div>

          <div className="appearance-palette-layout">
            <div className="appearance-swatch-list">
              {colorFields.map(({ id, label, hint }) => (
                <div className="appearance-swatch-row" key={id}>
                  <input
                    aria-label={`Choose ${label.toLowerCase()} color`}
                    className="appearance-color-input"
                    disabled={savingColors || imageActionBusy}
                    id={`appearance-color-${id}`}
                    onChange={(event) =>
                      setColors((current) => ({ ...current, [id]: event.target.value }))
                    }
                    type="color"
                    value={colors[id]}
                  />
                  <label htmlFor={`appearance-color-${id}`}>
                    <strong>{label}</strong>
                    <span>{hint}</span>
                  </label>
                  <code>{colors[id].toUpperCase()}</code>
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
                  {images.siteLogo ? (
                    <SiteBrandImage className="appearance-preview-logo" src={images.siteLogo} />
                  ) : (
                    SITE_BRAND_MARK
                  )}
                </span>
                <small>STUDIO · PHOTOGRAPHY</small>
                <span className="appearance-preview-links">PORTFOLIO · ABOUT · CONTACT</span>
              </div>
              <div className="appearance-preview-copy">
                <p>PALETTE PREVIEW</p>
                <h4>
                  Stories, held
                  <br />
                  <em>in good light.</em>
                </h4>
                <span>A considered palette for the public site.</span>
                <button type="button">Begin your story ↗</button>
              </div>
              <div className="appearance-preview-surface">Section surface</div>
            </div>
          </div>
        </section>
      ) : null}

      {activeTab === "photographs" ? (
        <section aria-labelledby="appearance-images-heading" className="studio-appearance-stack">
          <div className="appearance-photos-bar">
            <div>
              <h2 id="appearance-images-heading">Page photographs</h2>
              <p>JPEG, PNG, WebP, or AVIF up to 100 MB. Framing adjusts focal position non-destructively.</p>
            </div>
            <div className="studio-segmented" role="tablist" aria-label="Filter photographs by page">
              {["All", ...photoGroups].map((group) => (
                <button
                  aria-selected={photoFilter === group}
                  key={group}
                  onClick={() => setPhotoFilter(group)}
                  role="tab"
                  type="button"
                >
                  {group}
                </button>
              ))}
            </div>
          </div>

          {!imageCropSettingsReady ? (
            <div className="studio-alert is-warning">
              <span>Apply <code>supabase/migrations/008_image_crop_positions.sql</code> to save crop framing.</span>
            </div>
          ) : null}
          {!mobileHeroImageReady && databaseReady ? (
            <div className="studio-alert is-warning">
              <span>Apply <code>supabase/migrations/011_mobile_hero_image.sql</code> to set a separate mobile homepage image.</span>
            </div>
          ) : null}

          {visiblePhotoGroups.map((group) => (
            <div className="appearance-photo-group" key={group}>
              <h3 className="appearance-group-title">{group}</h3>
              <div className="appearance-photo-grid">
                {photoSlots
                  .filter((slot) => slot.group === group)
                  .map((slot) => renderSlotCard(slot))}
              </div>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
