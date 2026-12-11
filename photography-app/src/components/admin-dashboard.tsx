"use client";

import { ImagePlus, Plus, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useState, type FormEvent } from "react";

type Gallery = {
  id: string;
  slug: string;
  title: string;
  category: string;
  location: string;
  description: string;
  published: boolean;
  created_at: string;
  cover_image: string | null;
  gallery_images: {
    id: string;
    image_url: string;
    alt_text: string;
    caption: string | null;
    position: number;
  }[];
};

type UploadItem = { file: File; altText: string; caption: string };
type ApiResult = { error?: string; gallery?: Gallery; galleries?: Gallery[] };

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function altFromFilename(filename: string) {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function AdminDashboard({ initialGalleries }: { initialGalleries: Gallery[] }) {
  const [galleries, setGalleries] = useState(initialGalleries);
  const [selectedId, setSelectedId] = useState(initialGalleries[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [category, setCategory] = useState("Portrait");
  const [location, setLocation] = useState("");
  const [shotAt, setShotAt] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const selectedGallery = galleries.find((gallery) => gallery.id === selectedId);

  async function createGallery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/galleries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, slug, category, location, shotAt, description }),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.gallery) throw new Error(result.error ?? "Could not create gallery.");
      const newGallery: Gallery = { ...result.gallery, cover_image: null, gallery_images: [] };
      setGalleries((current) => [newGallery, ...current]);
      setSelectedId(newGallery.id);
      setTitle("");
      setSlug("");
      setSlugEdited(false);
      setLocation("");
      setShotAt("");
      setDescription("");
      setMessage({ error: false, text: "Gallery created as a draft. Add photographs below." });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not create gallery." });
    } finally {
      setBusy(false);
    }
  }

  function chooseFiles(selectedFiles: FileList | null) {
    if (!selectedFiles) return;
    const newFiles = Array.from(selectedFiles);
    if (newFiles.length + files.length > 12) {
      setMessage({ error: true, text: "Choose up to 12 images in one upload." });
      return;
    }
    const unsupported = newFiles.find(
      (file) => !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type),
    );
    if (unsupported) {
      setMessage({ error: true, text: `${unsupported.name} is not a supported image format.` });
      return;
    }
    const tooLarge = newFiles.find((file) => file.size > 12 * 1024 * 1024);
    if (tooLarge) {
      setMessage({ error: true, text: `${tooLarge.name} is larger than 12 MB.` });
      return;
    }
    setFiles((current) => [
      ...current,
      ...newFiles.map((file) => ({ file, altText: altFromFilename(file.name), caption: "" })),
    ]);
    setMessage(null);
  }

  function movePendingFile(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= files.length) return;
    setFiles((current) => {
      const reordered = [...current];
      [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
      return reordered;
    });
  }

  async function moveGalleryImage(gallery: Gallery, index: number, direction: -1 | 1) {
    const images = [...gallery.gallery_images].sort((a, b) => a.position - b.position);
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    [images[index], images[nextIndex]] = [images[nextIndex], images[index]];
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}/images`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageIds: images.map((image) => image.id) }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not reorder photographs.");
      const orderedImages = images.map((image, position) => ({ ...image, position }));
      setGalleries((current) =>
        current.map((item) =>
          item.id === gallery.id ? { ...item, gallery_images: orderedImages } : item,
        ),
      );
      setMessage({ error: false, text: "Photograph order saved." });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not reorder photographs." });
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhotos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGallery || files.length === 0) return;
    if (files.some((item) => item.altText.trim().length < 3)) {
      setMessage({ error: true, text: "Add descriptive alt text for every photograph." });
      return;
    }
    setBusy(true);
    setMessage(null);
    const formData = new FormData();
    const submittedFiles = files;
    submittedFiles.forEach((item, index) => {
      formData.append("images", item.file);
      formData.append(`altText_${index}`, item.altText.trim());
      formData.append(`caption_${index}`, item.caption.trim());
    });
    try {
      const response = await fetch(`/api/admin/galleries/${selectedGallery.id}/images`, {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as {
        error?: string;
        warning?: string;
        uploaded?: { index: number; name: string }[];
        failed?: { index: number; name: string; error: string }[];
      };
      if (!response.ok && !result.uploaded?.length) {
        throw new Error(result.error ?? result.failed?.[0]?.error ?? "Photo upload failed.");
      }
      const uploadedCount = result.uploaded?.length ?? 0;
      const failures = result.failed ?? [];
      setMessage({
        error: failures.length > 0 || Boolean(result.warning),
        text: [
          uploadedCount ? `${uploadedCount} photograph${uploadedCount === 1 ? "" : "s"} added.` : "",
          ...failures.map((item) => `${item.name}: ${item.error}`),
          result.warning ?? "",
        ].filter(Boolean).join(" "),
      });
      if (uploadedCount > 0) {
        const failedFiles = new Set(
          submittedFiles
            .filter((_, index) => failures.some((failure) => failure.index === index))
            .map((item) => item.file),
        );
        setFiles((current) => current.filter((item) => failedFiles.has(item.file)));
        const refreshResponse = await fetch("/api/admin/galleries");
        const refreshed = (await refreshResponse.json()) as ApiResult;
        if (refreshResponse.ok && refreshed.galleries) {
          setGalleries(refreshed.galleries);
        } else {
          setMessage({
            error: true,
            text: "Photographs were added, but the gallery list could not refresh. Reload the page to see them.",
          });
        }
      }
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Photo upload failed." });
    } finally {
      setBusy(false);
    }
  }

  async function togglePublished(gallery: Gallery) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !gallery.published }),
      });
      const result = (await response.json()) as { error?: string; gallery?: { published: boolean } };
      if (!response.ok || !result.gallery) throw new Error(result.error ?? "Could not update gallery.");
      setGalleries((current) =>
        current.map((item) =>
          item.id === gallery.id ? { ...item, published: result.gallery!.published } : item,
        ),
      );
      setMessage({
        error: false,
        text: result.gallery.published ? "Gallery published." : "Gallery returned to draft.",
      });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not update gallery." });
    } finally {
      setBusy(false);
    }
  }

  async function setCover(gallery: Gallery, image: Gallery["gallery_images"][number]) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverImageId: image.id }),
      });
      const result = (await response.json()) as {
        error?: string;
        gallery?: { cover_image: string | null };
      };
      if (!response.ok || !result.gallery) throw new Error(result.error ?? "Could not change the cover.");
      setGalleries((current) =>
        current.map((item) =>
          item.id === gallery.id ? { ...item, cover_image: result.gallery!.cover_image } : item,
        ),
      );
      setMessage({ error: false, text: "Gallery cover updated." });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not change the cover." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-columns">
      <section className="admin-panel">
        <header className="admin-panel-header">
          <h2>Your galleries</h2>
          <span>{galleries.length} {galleries.length === 1 ? "STORY" : "STORIES"}</span>
        </header>
        <div className="admin-panel-content">
          {galleries.length === 0 ? (
            <div className="admin-empty">
              <ImagePlus aria-hidden="true" size={23} strokeWidth={1.2} />
              <p>Your first story is waiting. Create a gallery to give its photographs a home.</p>
            </div>
          ) : (
            <div className="admin-gallery-list">
              {galleries.map((gallery) => (
                <article className="admin-gallery-row" key={gallery.id}>
                  <button
                    className="gallery-select"
                    onClick={() => {
                      setSelectedId(gallery.id);
                      setFiles([]);
                      setMessage(null);
                    }}
                    type="button"
                  >
                    <span className="admin-gallery-title">{gallery.title}</span>
                    <span className="admin-gallery-meta">{gallery.category} · {gallery.location || "No location"}</span>
                  </button>
                  <div className="admin-gallery-actions">
                    <span className={`admin-badge${gallery.published ? " published" : ""}`}>
                      {gallery.published ? "Published" : "Draft"}
                    </span>
                    <button
                      aria-label={gallery.published ? `Unpublish ${gallery.title}` : `Publish ${gallery.title}`}
                      className="text-button"
                      disabled={busy}
                      onClick={() => togglePublished(gallery)}
                      type="button"
                    >
                      {gallery.published ? "Unpublish" : "Publish"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {selectedGallery?.gallery_images.length ? (
            <div className="admin-image-order">
              <p className="eyebrow">Photograph sequence · {selectedGallery.title}</p>
              {selectedGallery.gallery_images
                .slice()
                .sort((a, b) => a.position - b.position)
                .map((image, index, ordered) => (
                  <div className="admin-image-row" key={image.id}>
                    <span className="admin-image-position">{String(index + 1).padStart(2, "0")}</span>
                    <Image
                      alt=""
                      className="admin-image-thumb"
                      height={55}
                      src={image.image_url}
                      width={44}
                    />
                    <span className="admin-image-alt" title={image.alt_text}>{image.alt_text}</span>
                    <button
                      className={`cover-choice${selectedGallery.cover_image === image.image_url ? " is-cover" : ""}`}
                      disabled={busy || selectedGallery.cover_image === image.image_url}
                      onClick={() => setCover(selectedGallery, image)}
                      type="button"
                    >
                      {selectedGallery.cover_image === image.image_url ? "Cover" : "Set cover"}
                    </button>
                    <div className="admin-image-move">
                      <button
                        aria-label={`Move photograph ${index + 1} up`}
                        disabled={busy || index === 0}
                        onClick={() => moveGalleryImage(selectedGallery, index, -1)}
                        type="button"
                      >
                        ↑
                      </button>
                      <button
                        aria-label={`Move photograph ${index + 1} down`}
                        disabled={busy || index === ordered.length - 1}
                        onClick={() => moveGalleryImage(selectedGallery, index, 1)}
                        type="button"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          ) : null}

          <form className="admin-create-form" onSubmit={createGallery}>
            <div className="admin-subheading">
              <span className="admin-subheading-icon"><Plus size={14} /></span>
              <h3>Create a new story</h3>
            </div>
            <div className="form-field">
              <label htmlFor="gallery-title">Gallery title *</label>
              <input
                id="gallery-title"
                maxLength={100}
                onChange={(event) => {
                  const value = event.target.value;
                  setTitle(value);
                  if (!slugEdited) setSlug(slugify(value));
                }}
                placeholder="A name that feels like the story"
                required
                value={title}
              />
            </div>
            <div className="form-field">
              <label htmlFor="gallery-slug">Page address *</label>
              <input
                id="gallery-slug"
                maxLength={100}
                onChange={(event) => {
                  setSlugEdited(true);
                  setSlug(slugify(event.target.value));
                }}
                required
                value={slug}
              />
            </div>
            <div className="form-field">
              <label htmlFor="gallery-category">Category *</label>
              <select id="gallery-category" onChange={(event) => setCategory(event.target.value)} value={category}>
                <option>Portrait</option>
                <option>Fashion</option>
                <option>Wedding</option>
                <option>Event</option>
                <option>Commercial</option>
                <option>Product</option>
                <option>Lifestyle</option>
                <option>Travel &amp; landscape</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="gallery-location">Location</label>
              <input
                id="gallery-location"
                maxLength={120}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="For example, Provence, France"
                value={location}
              />
            </div>
            <div className="form-field">
              <label htmlFor="gallery-date">Project date</label>
              <input
                id="gallery-date"
                onChange={(event) => setShotAt(event.target.value)}
                type="date"
                value={shotAt}
              />
            </div>
            <div className="form-field">
              <label htmlFor="gallery-description">A few words about the story</label>
              <textarea
                id="gallery-description"
                maxLength={1000}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What makes this story yours?"
                value={description}
              />
            </div>
            <button className="admin-button" disabled={busy} type="submit">
              {busy ? "Creating…" : "Create gallery"} <Plus size={14} />
            </button>
          </form>
        </div>
      </section>

      <section className="admin-panel">
        <header className="admin-panel-header">
          <h2>Add photographs</h2>
          <span>ORIGINAL + WEB OPTIMIZED</span>
        </header>
        <div className="admin-panel-content">
          {selectedGallery ? (
            <>
              <label className="eyebrow" htmlFor="upload-gallery">Add to a story</label>
              <select
                className="admin-select"
                id="upload-gallery"
                onChange={(event) => {
                  setSelectedId(event.target.value);
                  setFiles([]);
                  setMessage(null);
                }}
                value={selectedGallery.id}
              >
                {galleries.map((gallery) => (
                  <option key={gallery.id} value={gallery.id}>{gallery.title}</option>
                ))}
              </select>
              <form className="admin-upload" onSubmit={uploadPhotos}>
                <h3>{selectedGallery.title}</h3>
                <p>
                  Upload up to 12 JPEG, PNG, WebP or AVIF photographs at a time (12 MB max each).
                  Originals stay private; optimized WebP versions are used on the site.
                </p>
                <label className="file-drop">
                  <Upload aria-hidden="true" size={20} strokeWidth={1.3} />
                  <span>Choose photographs from your device</span>
                  <span>JPEG · PNG · WEBP · AVIF</span>
                  <input
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    multiple
                    onChange={(event) => {
                      chooseFiles(event.target.files);
                      event.currentTarget.value = "";
                    }}
                    type="file"
                  />
                </label>
                {files.length ? (
                  <div className="file-list">
                    {files.map((item, index) => (
                      <div className="file-list-item" key={`${item.file.name}-${item.file.lastModified}`}>
                        <div className="file-item-fields">
                          <span title={item.file.name}>{item.file.name}</span>
                          <input
                            aria-label={`Alt text for ${item.file.name}`}
                            maxLength={300}
                            onChange={(event) =>
                              setFiles((current) =>
                                current.map((file, fileIndex) =>
                                  fileIndex === index ? { ...file, altText: event.target.value } : file,
                                ),
                              )
                            }
                            placeholder="Describe this photograph"
                            value={item.altText}
                          />
                          <input
                            aria-label={`Caption for ${item.file.name}`}
                            maxLength={300}
                            onChange={(event) =>
                              setFiles((current) =>
                                current.map((file, fileIndex) =>
                                  fileIndex === index ? { ...file, caption: event.target.value } : file,
                                ),
                              )
                            }
                            placeholder="Caption (optional)"
                            value={item.caption}
                          />
                        </div>
                        <button
                          aria-label={`Move ${item.file.name} up`}
                          disabled={index === 0}
                          onClick={() => movePendingFile(index, -1)}
                          type="button"
                        >
                          ↑
                        </button>
                        <button
                          aria-label={`Move ${item.file.name} down`}
                          disabled={index === files.length - 1}
                          onClick={() => movePendingFile(index, 1)}
                          type="button"
                        >
                          ↓
                        </button>
                        <button
                          aria-label={`Remove ${item.file.name}`}
                          onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                          type="button"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                <button className="admin-button" disabled={busy || files.length === 0} type="submit">
                  {busy ? "Adding photographs…" : `Add ${files.length || ""} ${files.length === 1 ? "photograph" : "photographs"}`}
                  {!busy ? <Upload size={14} /> : null}
                </button>
              </form>
            </>
          ) : (
            <div className="admin-empty">
              <ImagePlus aria-hidden="true" size={23} strokeWidth={1.2} />
              <p>Create a gallery first. Once your story has a home, you can start adding photographs.</p>
            </div>
          )}
          {message ? (
            <p className={`admin-message${message.error ? " is-error" : ""}`} role={message.error ? "alert" : "status"}>
              {message.text}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
