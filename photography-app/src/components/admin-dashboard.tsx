"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  FileText,
  GripVertical,
  ImagePlus,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { signOut } from "@/app/admin/actions";
import { SiteBrandImage } from "@/components/site-brand-image";
import { SITE_BRAND_MARK } from "@/lib/site-brand";
import { createPreviewThumbnail, optimizeImage } from "@/lib/optimize-image";
import { cropPositionStyle, type CropPosition } from "@/lib/image-crop";
import {
  MAX_IMAGE_DIMENSION,
  MAX_ORIGINAL_BYTES,
  MAX_UPLOAD_QUEUE_ITEMS,
  MAX_WEBP_QUALITY,
  MIN_WEBP_QUALITY,
  WEBP_QUALITY,
} from "@/lib/image-optimization-options";
import { galleryLayouts, type GalleryLayout } from "@/lib/site";

type GalleryImage = {
  id: string;
  image_url: string;
  public_path: string;
  alt_text: string;
  caption: string | null;
  position: number;
  crop_x: number;
  crop_y: number;
  admin_image_url?: string;
  admin_image_error?: string;
};

type Gallery = {
  id: string;
  slug: string;
  title: string;
  category: string;
  layout_variant: GalleryLayout;
  featured: boolean;
  featured_position: number;
  location: string;
  shot_at: string | null;
  description: string;
  published: boolean;
  created_at: string;
  cover_image: string | null;
  gallery_images: GalleryImage[];
};

type QueueStatus = "queued" | "optimizing" | "uploading" | "uploaded" | "failed" | "cancelled";
type UploadItem = {
  id: string;
  file: File;
  previewUrl: string;
  altText: string;
  caption: string;
  status: QueueStatus;
  progress: number;
  error?: string;
  previewError?: string;
};

type Message = { error: boolean; text: string };
type ApiResult = {
  error?: string;
  warning?: string;
  gallery?: Partial<Gallery>;
  galleries?: Gallery[];
  image?: {
    id: string;
    alt_text: string;
    caption: string | null;
    crop_x?: number;
    crop_y?: number;
  };
  uploaded?: { id: string; name: string; position: number };
  replaced?: boolean;
  cleanupPending?: boolean;
  deleted?: boolean;
  pending?: number;
  cleaned?: number;
};

async function responseJson(response: Response): Promise<ApiResult> {
  return response.json().catch(() => ({})) as Promise<ApiResult>;
}

function sendForm(
  url: string,
  method: "POST" | "PUT",
  formData: FormData,
  onProgress: (progress: number) => void,
): Promise<ApiResult> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      let result: ApiResult;
      try {
        result = JSON.parse(request.responseText) as ApiResult;
      } catch {
        reject(new Error("The server returned an unreadable upload response."));
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(result.error ?? "Photograph upload failed."));
        return;
      }
      resolve(result);
    };
    request.onerror = () => reject(new Error("Network connection interrupted during upload."));
    request.onabort = () => reject(new Error("Upload was cancelled."));
    request.send(formData);
  });
}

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
  const name = filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return name.length >= 3 ? name : `Photograph ${name || "from the studio"}`;
}

function formatBytes(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusLabel(status: QueueStatus) {
  switch (status) {
    case "optimizing":
      return "Optimizing";
    case "uploading":
      return "Uploading";
    case "uploaded":
      return "Uploaded";
    case "failed":
      return "Failed";
    case "cancelled":
      return "Cancelled";
    default:
      return "Waiting";
  }
}

export function AdminDashboard({
  initialGalleries,
  appearanceContent,
  siteContent,
  siteName,
  brandLogoSrc,
}: {
  initialGalleries: Gallery[];
  appearanceContent: ReactNode;
  siteContent: ReactNode;
  siteName: string;
  brandLogoSrc?: string;
}) {
  const [galleries, setGalleries] = useState(initialGalleries);
  const [selectedId, setSelectedId] = useState(initialGalleries[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [category, setCategory] = useState("Portrait");
  const [location, setLocation] = useState("");
  const [shotAt, setShotAt] = useState("");
  const [description, setDescription] = useState("");
  const [layoutVariant, setLayoutVariant] = useState<GalleryLayout>("editorial-masonry");
  const [files, setFiles] = useState<UploadItem[]>([]);
  const [webpQuality, setWebpQuality] = useState(Math.round(WEBP_QUALITY * 100));
  const filesRef = useRef<UploadItem[]>([]);
  const cancelledIds = useRef(new Set<string>());
  const uploading = useRef(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [cleanupPending, setCleanupPending] = useState(false);
  const [orderDraft, setOrderDraft] = useState<{ galleryId: string; ids: string[] } | null>(null);
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);
  const [sequenceView, setSequenceView] = useState<"grid" | "rhythm">("grid");
  const [activeStudioSection, setActiveStudioSection] = useState<
    "upload" | "plates" | "optimization" | "appearance" | "content"
  >("upload");
  const [appearanceOpened, setAppearanceOpened] = useState(false);
  const [contentOpened, setContentOpened] = useState(false);
  const [metadataDrafts, setMetadataDrafts] = useState<
    Record<string, { altText: string; caption: string }>
  >({});
  const [metadataSavingId, setMetadataSavingId] = useState<string | null>(null);
  const [cropSavingId, setCropSavingId] = useState<string | null>(null);
  const [cropDrafts, setCropDrafts] = useState<Record<string, CropPosition>>({});
  const [replacingImageId, setReplacingImageId] = useState<string | null>(null);
  const [replacementProgress, setReplacementProgress] = useState(0);

  const selectedGallery = galleries.find((gallery) => gallery.id === selectedId);
  const persistedImages = selectedGallery
    ? [...selectedGallery.gallery_images].sort((a, b) => a.position - b.position)
    : [];
  const persistedIds = persistedImages.map((image) => image.id);
  const displayedIds = orderDraft?.galleryId === selectedId ? orderDraft.ids : persistedIds;
  const imageById = new Map(persistedImages.map((image) => [image.id, image]));
  const displayedImages = displayedIds
    .map((id) => imageById.get(id))
    .filter((image): image is GalleryImage => Boolean(image));
  const orderIsDirty =
    displayedIds.length !== persistedIds.length ||
    displayedIds.some((id, index) => id !== persistedIds[index]);
  const totalProgress = files.length
    ? Math.round(files.reduce((total, item) => total + item.progress, 0) / files.length)
    : 0;
  const uploadedCount = files.filter((item) => item.status === "uploaded").length;
  const queuedCount = files.filter((item) => item.status === "queued").length;
  const failedCount = files.filter((item) => item.status === "failed").length;

  function startNewGallery() {
    setActiveStudioSection("upload");
    window.requestAnimationFrame(() => {
      const createGallery = document.getElementById("create-gallery");
      if (createGallery instanceof HTMLDetailsElement) createGallery.open = true;
      createGallery?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      document.getElementById("gallery-title")?.focus({ preventScroll: true });
    });
  }

  function startEditingGallery(gallery: Gallery) {
    setSelectedId(gallery.id);
    clearFileQueue();
    setMessage(null);
    window.requestAnimationFrame(() => {
      const details = document.getElementById("edit-gallery-details");
      if (details instanceof HTMLDetailsElement) details.open = true;
      details?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      document.getElementById("edit-gallery-title")?.focus({ preventScroll: true });
    });
  }

  function openAppearance() {
    setAppearanceOpened(true);
    setActiveStudioSection("appearance");
  }

  function openSiteContent() {
    setContentOpened(true);
    setActiveStudioSection("content");
  }

  useEffect(() => {
    return () => {
      filesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  function updateFiles(updater: (current: UploadItem[]) => UploadItem[]) {
    setFiles((current) => {
      const next = updater(current);
      filesRef.current = next;
      return next;
    });
  }

  function cropForImage(image: GalleryImage) {
    return cropDrafts[image.id] ?? { x: image.crop_x, y: image.crop_y };
  }

  function clearFileQueue() {
    filesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    filesRef.current = [];
    setFiles([]);
  }

  async function refreshGalleries() {
    const response = await fetch("/api/admin/galleries");
    const result = await responseJson(response);
    if (!response.ok || !result.galleries) {
      throw new Error(result.error ?? "Could not refresh the gallery list.");
    }
    setGalleries(result.galleries);
    setOrderDraft(null);
  }

  async function createGallery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/galleries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          category,
          location,
          shotAt,
          description,
          layoutVariant,
        }),
      });
      const result = await responseJson(response);
      if (!response.ok || !result.gallery) {
        throw new Error(result.error ?? "Could not create gallery.");
      }
      const created = result.gallery;
      if (!created.id) throw new Error("The new gallery was not returned by the server.");
      const newGallery: Gallery = {
        id: created.id,
        slug: created.slug ?? slug,
        title: created.title ?? title,
        category: created.category ?? category,
        layout_variant: created.layout_variant ?? layoutVariant,
        featured: created.featured ?? false,
        featured_position: created.featured_position ?? 0,
        location: created.location ?? location,
        shot_at: created.shot_at ?? (shotAt || null),
        description: created.description ?? description,
        published: created.published ?? false,
        created_at: created.created_at ?? new Date().toISOString(),
        cover_image: null,
        gallery_images: [],
      };
      const hasStagedPhotographs = !selectedGallery && filesRef.current.length > 0;
      if (selectedGallery) clearFileQueue();
      setGalleries((current) => [newGallery, ...current]);
      setSelectedId(newGallery.id);
      setTitle("");
      setSlug("");
      setSlugEdited(false);
      setLocation("");
      setShotAt("");
      setDescription("");
      setMessage({
        error: false,
        text: hasStagedPhotographs
          ? "Draft saved. Your selected photographs are ready to upload."
          : "Draft saved. Add photographs when the story is ready.",
      });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not create gallery." });
    } finally {
      setIsBusy(false);
    }
  }

  function chooseFiles(selectedFiles: FileList | null) {
    if (!selectedFiles) return;
    const remaining = MAX_UPLOAD_QUEUE_ITEMS - filesRef.current.length;
    if (remaining <= 0) {
      setMessage({ error: true, text: `The upload queue holds up to ${MAX_UPLOAD_QUEUE_ITEMS} photographs.` });
      return;
    }
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(selectedFiles)) {
      if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
        rejected.push(`${file.name}: unsupported format`);
      } else if (file.size === 0 || file.size > MAX_ORIGINAL_BYTES) {
        rejected.push(`${file.name}: must be 100 MB or smaller`);
      } else if (accepted.length < remaining) {
        accepted.push(file);
      }
    }
    const added = accepted.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      altText: altFromFilename(file.name),
      caption: "",
      status: "queued" as const,
      progress: 0,
    }));
    updateFiles((current) => [...current, ...added]);
    void generateQueuePreviews(added);
    setMessage(
      rejected.length
        ? { error: true, text: rejected.slice(0, 3).join(". ") }
        : accepted.length < selectedFiles.length
          ? { error: true, text: `Queue limit reached. Added ${accepted.length} photograph(s).` }
          : null,
    );
  }

  async function generateQueuePreviews(items: UploadItem[]) {
    for (const item of items) {
      try {
        const thumbnail = await createPreviewThumbnail(item.file);
        const previewUrl = URL.createObjectURL(thumbnail);
        const currentItem = filesRef.current.find((entry) => entry.id === item.id);
        if (!currentItem) {
          URL.revokeObjectURL(previewUrl);
          continue;
        }
        URL.revokeObjectURL(currentItem.previewUrl);
        updateFiles((current) =>
          current.map((entry) =>
            entry.id === item.id ? { ...entry, previewUrl, previewError: undefined } : entry,
          ),
        );
      } catch (error) {
        console.error("Could not generate an upload preview thumbnail.", error);
        updateFiles((current) =>
          current.map((entry) =>
            entry.id === item.id
              ? { ...entry, previewError: "Preview thumbnail could not be generated." }
              : entry,
          ),
        );
        setMessage({
          error: true,
          text: `Could not create a preview thumbnail for ${item.file.name}. The original preview remains available.`,
        });
      }
    }
  }

  function onDropFiles(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragOver(false);
    chooseFiles(event.dataTransfer.files);
  }

  function movePendingFile(id: string, direction: -1 | 1) {
    updateFiles((current) => {
      const index = current.findIndex((item) => item.id === id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
      if (current[index].status === "optimizing" || current[index].status === "uploading") return current;
      const reordered = [...current];
      [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
      return reordered;
    });
  }

  async function processUploads(items: UploadItem[], galleryId: string, quality: number) {
    if (uploading.current) return;
    uploading.current = true;
    setIsUploading(true);
    setMessage(null);
    let uploadedCount = 0;
    let failedNow = 0;
    try {
      for (const initialItem of items) {
        const currentItem = filesRef.current.find((item) => item.id === initialItem.id);
        if (!currentItem || cancelledIds.current.has(currentItem.id)) continue;
        if (!["queued", "failed"].includes(currentItem.status)) continue;
        updateFiles((current) =>
          current.map((item) =>
            item.id === currentItem.id
              ? { ...item, status: "optimizing", progress: 0, error: undefined }
              : item,
          ),
        );
        try {
          const currentMetadata =
            filesRef.current.find((item) => item.id === currentItem.id) ?? currentItem;
          const optimized = await optimizeImage(
            currentMetadata.file,
            (progress) => {
              updateFiles((current) =>
                current.map((item) =>
                  item.id === currentItem.id
                    ? { ...item, progress: Math.round(progress * 0.45) }
                    : item,
                ),
              );
            },
            quality,
          );
          if (cancelledIds.current.has(currentItem.id)) {
            updateFiles((current) =>
              current.map((item) =>
                item.id === currentItem.id
                  ? { ...item, status: "cancelled", progress: 0 }
                  : item,
              ),
            );
            continue;
          }
          updateFiles((current) =>
            current.map((item) =>
              item.id === currentItem.id ? { ...item, status: "uploading", progress: 45 } : item,
            ),
          );
          const formData = new FormData();
          formData.append("original", currentMetadata.file);
          formData.append("optimized", optimized, `${currentMetadata.file.name.replace(/\.[^.]+$/, "")}.webp`);
          formData.append("uploadRequestId", currentMetadata.id);
          formData.append("altText", currentMetadata.altText.trim());
          formData.append("caption", currentMetadata.caption.trim());
          const result = await sendForm(
            `/api/admin/galleries/${galleryId}/images`,
            "POST",
            formData,
            (progress) => {
              updateFiles((current) =>
                current.map((item) =>
                  item.id === currentItem.id
                    ? { ...item, progress: 45 + Math.round(progress * 0.55) }
                    : item,
                ),
              );
            },
          );
          if (!result.uploaded) {
            if (result.cleanupPending) setCleanupPending(true);
            throw new Error(result.error ?? "Photograph upload did not complete.");
          }
          updateFiles((current) =>
            current.map((item) =>
              item.id === currentItem.id
                ? { ...item, status: "uploaded", progress: 100, error: undefined }
                : item,
            ),
          );
          uploadedCount += 1;
          if (result.warning) setMessage({ error: true, text: result.warning });
        } catch (error) {
          updateFiles((current) =>
            current.map((item) =>
              item.id === currentItem.id
                ? {
                    ...item,
                    status: "failed",
                    error: error instanceof Error ? error.message : "Photograph upload failed.",
                  }
                : item,
            ),
          );
          failedNow += 1;
          if ((error instanceof Error && error.message.toLowerCase().includes("cleanup"))) {
            setCleanupPending(true);
          }
        }
      }
      if (uploadedCount > 0) {
        try {
          await refreshGalleries();
          setMessage({
            error: failedNow > 0,
            text: `${uploadedCount} photograph${uploadedCount === 1 ? "" : "s"} uploaded.${failedNow ? ` ${failedNow} need attention; retry them from the queue.` : ""}`,
          });
        } catch (error) {
          setMessage({
            error: true,
            text: error instanceof Error
              ? `Photographs uploaded, but ${error.message}`
              : "Photographs uploaded, but the gallery could not refresh.",
          });
        }
      } else if (failedNow > 0) {
        setMessage({ error: true, text: `${failedNow} photograph${failedNow === 1 ? "" : "s"} failed. Retry from the queue.` });
      }
    } finally {
      uploading.current = false;
      setIsUploading(false);
    }
  }

  async function uploadPhotos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGallery) return;
    const queued = files.filter((item) => item.status === "queued" || item.status === "failed");
    if (queued.some((item) => item.altText.trim().length < 3)) {
      setMessage({ error: true, text: "Add descriptive alt text (at least 3 characters) for every photograph." });
      return;
    }
    if (queued.length) await processUploads(queued, selectedGallery.id, webpQuality / 100);
  }

  function retryFailedUploads() {
    if (!selectedGallery) return;
    const failed = filesRef.current.filter((item) => item.status === "failed");
    if (failed.some((item) => item.altText.trim().length < 3)) {
      setMessage({ error: true, text: "Add descriptive alt text (at least 3 characters) for every failed photograph." });
      return;
    }
    if (failed.length) void processUploads(failed, selectedGallery.id, webpQuality / 100);
  }

  function cancelWaitingUploads() {
    const waiting = filesRef.current.filter((item) => item.status === "queued");
    waiting.forEach((item) => cancelledIds.current.add(item.id));
    updateFiles((current) =>
      current.map((item) =>
        item.status === "queued" ? { ...item, status: "cancelled", progress: 0 } : item,
      ),
    );
  }

  function retryUpload(item: UploadItem) {
    cancelledIds.current.delete(item.id);
    updateFiles((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, status: "queued", progress: 0, error: undefined } : entry,
      ),
    );
    if (selectedGallery) {
      void processUploads([{ ...item, status: "queued" }], selectedGallery.id, webpQuality / 100);
    }
  }

  function removeQueueItem(item: UploadItem) {
    if (item.status === "optimizing" || item.status === "uploading") return;
    URL.revokeObjectURL(item.previewUrl);
    cancelledIds.current.delete(item.id);
    updateFiles((current) => current.filter((entry) => entry.id !== item.id));
  }

  async function patchGallery(gallery: Gallery, changes: Record<string, unknown>, successText: string) {
    setIsBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const result = await responseJson(response);
      if (!response.ok || !result.gallery) {
        throw new Error(result.error ?? "Could not update gallery.");
      }
      setGalleries((current) =>
        current.map((item) =>
          item.id === gallery.id ? { ...item, ...result.gallery } as Gallery : item,
        ),
      );
      setMessage({ error: false, text: successText });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not update gallery." });
    } finally {
      setIsBusy(false);
    }
  }

  async function updateGallery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGallery) return;
    const formData = new FormData(event.currentTarget);
    await patchGallery(
      selectedGallery,
      {
        title: String(formData.get("title") ?? ""),
        slug: String(formData.get("slug") ?? ""),
        category: String(formData.get("category") ?? ""),
        location: String(formData.get("location") ?? ""),
        shotAt: String(formData.get("shotAt") ?? ""),
        description: String(formData.get("description") ?? ""),
      },
      "Gallery details saved.",
    );
  }

  async function deleteGallery(gallery: Gallery) {
    if (
      !window.confirm(
        `Permanently delete "${gallery.title}" and all ${gallery.gallery_images.length} photographs? This cannot be undone.`,
      )
    ) {
      return;
    }

    setIsBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}`, { method: "DELETE" });
      const result = await responseJson(response);
      if ((!response.ok && response.status !== 207) || !result.deleted) {
        throw new Error(result.error ?? "Could not delete gallery.");
      }

      setGalleries((current) => current.filter((item) => item.id !== gallery.id));
      if (selectedId === gallery.id) {
        setSelectedId(galleries.find((item) => item.id !== gallery.id)?.id ?? "");
        clearFileQueue();
      }
      setOrderDraft((current) => current?.galleryId === gallery.id ? null : current);
      setCleanupPending(Boolean(result.cleanupPending));
      setMessage({
        error: Boolean(result.cleanupPending),
        text: result.warning ?? "Gallery and photographs deleted.",
      });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not delete gallery." });
    } finally {
      setIsBusy(false);
    }
  }

  async function saveImageOrder() {
    if (!selectedGallery || !orderIsDirty) return;
    setIsBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${selectedGallery.id}/images`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageIds: displayedIds }),
      });
      const result = await responseJson(response);
      if (!response.ok) throw new Error(result.error ?? "Could not save photograph order.");
      const orderedImages = displayedIds
        .map((id, position) => {
          const image = imageById.get(id);
          return image ? { ...image, position } : null;
        })
        .filter((image): image is GalleryImage => Boolean(image));
      setGalleries((current) =>
        current.map((item) =>
          item.id === selectedGallery.id ? { ...item, gallery_images: orderedImages } : item,
        ),
      );
      setOrderDraft(null);
      setMessage({ error: false, text: "Photograph sequence saved." });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not save photograph order." });
    } finally {
      setIsBusy(false);
    }
  }

  function discardImageOrder() {
    setOrderDraft(null);
  }

  function reorderImage(sourceId: string, targetId: string) {
    if (sourceId === targetId || !selectedGallery) return;
    const ids = [...displayedIds];
    const sourceIndex = ids.indexOf(sourceId);
    const targetIndex = ids.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    ids.splice(sourceIndex, 1);
    ids.splice(targetIndex, 0, sourceId);
    setOrderDraft({ galleryId: selectedGallery.id, ids });
  }

  async function saveImageMetadata(gallery: Gallery, image: GalleryImage) {
    const metadata = metadataDrafts[image.id] ?? {
      altText: image.alt_text,
      caption: image.caption ?? "",
    };
    setMetadataSavingId(image.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}/images/${image.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(metadata),
      });
      const result = await responseJson(response);
      if (!response.ok || !result.image) {
        throw new Error(result.error ?? "Could not save photograph details.");
      }
      setGalleries((current) =>
        current.map((item) =>
          item.id === gallery.id
            ? {
                ...item,
                gallery_images: item.gallery_images.map((photo) =>
                  photo.id === image.id
                    ? {
                        ...photo,
                        alt_text: result.image?.alt_text ?? metadata.altText,
                        caption: result.image?.caption ?? (metadata.caption || null),
                        crop_x: result.image?.crop_x ?? photo.crop_x,
                        crop_y: result.image?.crop_y ?? photo.crop_y,
                      }
                    : photo,
                ),
              }
            : item,
        ),
      );
      setMetadataDrafts((current) => {
        const next = { ...current };
        delete next[image.id];
        return next;
      });
      setMessage({ error: false, text: "Photograph details saved." });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not save photograph details." });
    } finally {
      setMetadataSavingId(null);
    }
  }

  async function saveImageCrop(gallery: Gallery, image: GalleryImage) {
    const crop = cropForImage(image);
    setCropSavingId(image.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}/images/${image.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cropX: crop.x, cropY: crop.y }),
      });
      const result = await responseJson(response);
      if (!response.ok || !result.image) {
        throw new Error(result.error ?? "Could not save photograph framing.");
      }
      const savedCrop = {
        x: result.image.crop_x ?? crop.x,
        y: result.image.crop_y ?? crop.y,
      };
      setGalleries((current) =>
        current.map((item) =>
          item.id === gallery.id
            ? {
                ...item,
                gallery_images: item.gallery_images.map((photo) =>
                  photo.id === image.id
                    ? { ...photo, crop_x: savedCrop.x, crop_y: savedCrop.y }
                    : photo,
                ),
              }
            : item,
        ),
      );
      setCropDrafts((current) => {
        const next = { ...current };
        delete next[image.id];
        return next;
      });
      setMessage({ error: false, text: "Photograph framing saved for the site." });
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not save photograph framing.",
      });
    } finally {
      setCropSavingId(null);
    }
  }

  async function replaceImage(gallery: Gallery, image: GalleryImage, file: File) {
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      setMessage({ error: true, text: "Choose a JPEG, PNG, WebP or AVIF photograph." });
      return;
    }
    if (file.size === 0 || file.size > MAX_ORIGINAL_BYTES) {
      setMessage({ error: true, text: "Replacement photographs must be 100 MB or smaller." });
      return;
    }
    const metadata = metadataDrafts[image.id] ?? {
      altText: image.alt_text,
      caption: image.caption ?? "",
    };
    setReplacingImageId(image.id);
    setReplacementProgress(0);
    setMessage(null);
    try {
      const optimized = await optimizeImage(
        file,
        (progress) => setReplacementProgress(Math.round(progress * 0.45)),
        webpQuality / 100,
      );
      const formData = new FormData();
      formData.append("original", file);
      formData.append("optimized", optimized, `${file.name.replace(/\.[^.]+$/, "")}.webp`);
      formData.append("uploadRequestId", crypto.randomUUID());
      formData.append("altText", metadata.altText);
      formData.append("caption", metadata.caption);
      const result = await sendForm(
        `/api/admin/galleries/${gallery.id}/images/${image.id}`,
        "PUT",
        formData,
        (progress) => setReplacementProgress(45 + Math.round(progress * 0.55)),
      );
      if (!result.replaced) {
        if (result.cleanupPending) setCleanupPending(true);
        throw new Error(result.error ?? "Photograph replacement did not complete.");
      }
      await refreshGalleries();
      setCleanupPending(Boolean(result.cleanupPending));
      setMessage({
        error: Boolean(result.warning),
        text: result.warning ?? "Photograph replaced. The previous image is retained until cleanup completes.",
      });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not replace photograph." });
      if (error instanceof Error && error.message.toLowerCase().includes("cleanup")) {
        setCleanupPending(true);
      }
    } finally {
      setReplacingImageId(null);
    }
  }

  async function deleteImage(gallery: Gallery, image: GalleryImage) {
    if (!window.confirm(`Delete "${image.alt_text}" from ${gallery.title}?`)) return;
    setIsBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/galleries/${gallery.id}/images/${image.id}`, {
        method: "DELETE",
      });
      const result = await responseJson(response);
      if (!response.ok && response.status !== 207) {
        throw new Error(result.error ?? "Could not delete photograph.");
      }
      setCleanupPending(Boolean(result.cleanupPending));
      await refreshGalleries();
      setMessage({
        error: Boolean(result.cleanupPending),
        text: result.warning ?? "Photograph deleted.",
      });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not delete photograph." });
    } finally {
      setIsBusy(false);
    }
  }

  async function retryStorageCleanup() {
    setIsBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/storage-cleanup", { method: "POST" });
      const result = await responseJson(response);
      if (!response.ok) throw new Error(result.error ?? "Could not retry storage cleanup.");
      setCleanupPending(Boolean(result.cleanupPending));
      setMessage({
        error: Boolean(result.cleanupPending),
        text: result.cleanupPending
          ? `${result.pending ?? 0} file(s) still need cleanup. Retry again later.`
          : `${result.cleaned ?? 0} storage file(s) cleaned up.`,
      });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not retry cleanup." });
    } finally {
      setIsBusy(false);
    }
  }

  function renderImageSequence() {
    if (!selectedGallery) return null;

    return (
      <section aria-labelledby="gallery-plates-title" className="admin-sequence-panel" id="reorder-section">
        <header className="admin-sequence-heading">
          <div>
            <p className="eyebrow">Gallery plates</p>
            <h2 id="gallery-plates-title">Photographs &amp; sequence</h2>
            <p>Drag photographs into a new order. Changes are saved only when you choose Save order.</p>
          </div>
          <div className="admin-order-actions">
            <span className="admin-unsaved" role="status">
              {orderIsDirty ? "Unsaved order changes" : "Sequence saved"}
            </span>
            <button
              className="admin-discard-order"
              disabled={!orderIsDirty || isBusy || isUploading}
              onClick={discardImageOrder}
              type="button"
            >
              Discard changes
            </button>
            <button
              className="admin-save-order"
              disabled={!orderIsDirty || isBusy || isUploading}
              onClick={() => void saveImageOrder()}
              type="button"
            >
              {isBusy ? "Saving…" : "Save order"}
            </button>
          </div>
        </header>

        <div className="admin-sequence-toolbar">
          <div aria-label="Gallery plates view" className="admin-sequence-tabs" role="tablist">
            <button
              aria-controls="gallery-plates-panel"
              aria-selected={sequenceView === "grid"}
              id="gallery-grid-tab"
              onClick={() => setSequenceView("grid")}
              role="tab"
              type="button"
            >
              Drag-and-drop grid
            </button>
            <button
              aria-controls="gallery-plates-panel"
              aria-selected={sequenceView === "rhythm"}
              id="gallery-rhythm-tab"
              onClick={() => setSequenceView("rhythm")}
              role="tab"
              type="button"
            >
              Editorial rhythm
            </button>
          </div>
          <span>{displayedImages.length} photographs</span>
        </div>

        {displayedImages.length ? (
          <div
            aria-labelledby={sequenceView === "grid" ? "gallery-grid-tab" : "gallery-rhythm-tab"}
            className={`admin-image-grid${sequenceView === "rhythm" ? " is-rhythm" : ""}`}
            id="gallery-plates-panel"
            role="tabpanel"
          >
            {displayedImages.map((image, index) => {
              const metadata = metadataDrafts[image.id] ?? {
                altText: image.alt_text,
                caption: image.caption ?? "",
              };
              const crop = cropForImage(image);

              return (
                <article
                  aria-label={`Photograph ${index + 1}: ${image.alt_text}`}
                  className={`admin-image-card${draggedImageId === image.id ? " is-dragging" : ""}`}
                  draggable={!isBusy}
                  key={image.id}
                  onDragEnd={() => setDraggedImageId(null)}
                  onDragOver={(event) => event.preventDefault()}
                  onDragStart={() => setDraggedImageId(image.id)}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (draggedImageId) reorderImage(draggedImageId, image.id);
                    setDraggedImageId(null);
                  }}
                >
                  <div className="admin-image-card-media">
                    {image.admin_image_error ? (
                      <span
                        aria-label="Secure image preview unavailable"
                        className="admin-image-preview-error"
                        role="img"
                      >
                        Preview unavailable
                      </span>
                    ) : (
                      <Image
                        alt=""
                        className="admin-image-card-image"
                        height={330}
                        src={image.admin_image_url ?? image.image_url}
                        style={{ objectPosition: cropPositionStyle(crop) }}
                        width={440}
                      />
                    )}
                    <span className="admin-image-card-position">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {selectedGallery.cover_image === image.public_path ? (
                      <span className="admin-image-card-cover">Cover</span>
                    ) : null}
                    <span aria-hidden="true" className="admin-image-card-grip">
                      <GripVertical size={17} />
                    </span>
                  </div>
                  <div className="admin-image-card-body">
                    <div className="admin-image-main">
                      <span className="admin-image-alt" title={image.alt_text}>
                        {image.alt_text}
                      </span>
                      <details className="admin-image-edit">
                        <summary>Edit details</summary>
                        <label>
                          Alt text
                          <input
                            maxLength={300}
                            onChange={(event) =>
                              setMetadataDrafts((current) => ({
                                ...current,
                                [image.id]: { ...metadata, altText: event.target.value },
                              }))
                            }
                            value={metadata.altText}
                          />
                        </label>
                        <label>
                          Caption
                          <input
                            maxLength={300}
                            onChange={(event) =>
                              setMetadataDrafts((current) => ({
                                ...current,
                                [image.id]: { ...metadata, caption: event.target.value },
                              }))
                            }
                            value={metadata.caption}
                          />
                        </label>
                        <button
                          className="text-button"
                          disabled={metadataSavingId === image.id}
                          onClick={() => void saveImageMetadata(selectedGallery, image)}
                          type="button"
                        >
                          {metadataSavingId === image.id ? "Saving…" : "Save details"}
                        </button>
                      </details>
                      <details className="admin-image-crop-details">
                        <summary>Adjust framing</summary>
                        <label>
                          Horizontal <output>{crop.x}%</output>
                          <input
                            aria-label={`Horizontal crop for ${image.alt_text}`}
                            max={100}
                            min={0}
                            onChange={(event) =>
                              setCropDrafts((current) => ({
                                ...current,
                                [image.id]: {
                                  ...(current[image.id] ?? crop),
                                  x: Number(event.target.value),
                                },
                              }))
                            }
                            type="range"
                            value={crop.x}
                          />
                        </label>
                        <label>
                          Vertical <output>{crop.y}%</output>
                          <input
                            aria-label={`Vertical crop for ${image.alt_text}`}
                            max={100}
                            min={0}
                            onChange={(event) =>
                              setCropDrafts((current) => ({
                                ...current,
                                [image.id]: {
                                  ...(current[image.id] ?? crop),
                                  y: Number(event.target.value),
                                },
                              }))
                            }
                            type="range"
                            value={crop.y}
                          />
                        </label>
                        <button
                          className="text-button"
                          disabled={isBusy || isUploading || cropSavingId !== null || (crop.x === 50 && crop.y === 50)}
                          onClick={() =>
                            setCropDrafts((current) => ({
                              ...current,
                              [image.id]: { x: 50, y: 50 },
                            }))
                          }
                          type="button"
                        >
                          Center crop
                        </button>
                        <button
                          className="text-button"
                          disabled={
                            isBusy ||
                            isUploading ||
                            cropSavingId !== null ||
                            (crop.x === image.crop_x && crop.y === image.crop_y)
                          }
                          onClick={() => void saveImageCrop(selectedGallery, image)}
                          type="button"
                        >
                          {cropSavingId === image.id ? "Saving…" : "Save framing"}
                        </button>
                      </details>
                    </div>
                    <div className="admin-image-actions">
                      <button
                        className={`cover-choice${selectedGallery.cover_image === image.public_path ? " is-cover" : ""}`}
                        disabled={isBusy || selectedGallery.cover_image === image.public_path}
                        onClick={() =>
                          void patchGallery(
                            selectedGallery,
                            { coverImageId: image.id },
                            "Gallery cover updated.",
                          )
                        }
                        type="button"
                      >
                        {selectedGallery.cover_image === image.public_path ? "Cover" : "Set cover"}
                      </button>
                      <label className="admin-replace-control">
                        {replacingImageId === image.id ? `${replacementProgress}%` : "Replace"}
                        <input
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={replacingImageId !== null}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void replaceImage(selectedGallery, image, file);
                            event.currentTarget.value = "";
                          }}
                          type="file"
                        />
                      </label>
                      <button
                        aria-label={`Delete ${image.alt_text}`}
                        className="admin-delete-image"
                        disabled={isBusy}
                        onClick={() => void deleteImage(selectedGallery, image)}
                        type="button"
                      >
                        <Trash2 aria-hidden="true" size={13} />
                      </button>
                      <div className="admin-image-move">
                        <button
                          aria-label={`Move photograph ${index + 1} up`}
                          disabled={isBusy || index === 0}
                          onClick={() =>
                            reorderImage(image.id, displayedImages[index - 1]?.id ?? image.id)
                          }
                          type="button"
                        >
                          <ArrowUp aria-hidden="true" size={13} />
                        </button>
                        <button
                          aria-label={`Move photograph ${index + 1} down`}
                          disabled={isBusy || index === displayedImages.length - 1}
                          onClick={() =>
                            reorderImage(image.id, displayedImages[index + 1]?.id ?? image.id)
                          }
                          type="button"
                        >
                          <ArrowDown aria-hidden="true" size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="admin-sequence-empty">
            <ImagePlus aria-hidden="true" size={24} strokeWidth={1.2} />
            <p>No photographs yet. Add the first plate to start shaping this gallery.</p>
            <a href="#upload-section">Go to image upload</a>
          </div>
        )}
        {displayedImages.length > 0 ? (
          <details className="admin-order-inspector">
            <summary>
              Atomic RPC payload <code>reorder_gallery_images</code>
            </summary>
            <code>
              {JSON.stringify({ p_gallery_id: selectedGallery.id, p_image_ids: displayedIds })}
            </code>
          </details>
        ) : null}
      </section>
    );
  }

  return (
    <div className={`admin-studio-layout admin-dashboard${activeStudioSection === "appearance" || activeStudioSection === "content" ? " is-appearance" : ""}`}>
      <aside className="admin-panel admin-gallery-sidebar">
        <div className="admin-studio-brand">
          <Link className="wordmark" href="/" aria-label={`${siteName} home`}>
            {brandLogoSrc
              ? <SiteBrandImage className="wordmark-logo-image" src={brandLogoSrc} />
              : <span className="wordmark-name">{SITE_BRAND_MARK}</span>}
            <span className="wordmark-note">STUDIO · PHOTOGRAPHY</span>
          </Link>
          <span className="admin-studio-caption">Protected admin studio</span>
          <div className="admin-studio-account">
            <a href="/" rel="noreferrer" target="_blank">View portfolio ↗</a>
            <form action={signOut}>
              <button type="submit">Sign out</button>
            </form>
          </div>
        </div>
        <nav aria-label="Studio sections" className="admin-studio-nav">
          <a
            aria-current={activeStudioSection === "upload" ? "location" : undefined}
            className={activeStudioSection === "upload" ? "is-current" : ""}
            href="#upload-section"
            onClick={() => setActiveStudioSection("upload")}
          >
            <Upload aria-hidden="true" size={15} />
            Upload &amp; Sequence
          </a>
          <a
            aria-current={activeStudioSection === "plates" ? "location" : undefined}
            className={activeStudioSection === "plates" ? "is-current" : ""}
            href="#reorder-section"
            onClick={() => setActiveStudioSection("plates")}
          >
            <GripVertical aria-hidden="true" size={15} />
            Gallery Plates
          </a>
          <a
            aria-current={activeStudioSection === "optimization" ? "location" : undefined}
            className={activeStudioSection === "optimization" ? "is-current" : ""}
            href="#optimization-section"
            onClick={() => setActiveStudioSection("optimization")}
          >
            <RefreshCw aria-hidden="true" size={15} />
            WebP &amp; Buckets
          </a>
          <a
            aria-current={activeStudioSection === "appearance" ? "page" : undefined}
            className={activeStudioSection === "appearance" ? "is-current" : ""}
            href="#site-appearance"
            onClick={(event) => {
              event.preventDefault();
              openAppearance();
            }}
          >
            <Eye aria-hidden="true" size={15} />
            Site appearance
          </a>
          <a
            aria-current={activeStudioSection === "content" ? "page" : undefined}
            className={activeStudioSection === "content" ? "is-current" : ""}
            href="#site-content"
            onClick={(event) => {
              event.preventDefault();
              openSiteContent();
            }}
          >
            <FileText aria-hidden="true" size={15} />
            Site content
          </a>
        </nav>
        <div className="admin-sidebar-create">
          <button className="admin-button" onClick={startNewGallery} type="button">
            <Plus aria-hidden="true" size={15} />
            New gallery
          </button>
        </div>
        <header className="admin-panel-header">
          <h2>Galleries</h2>
          <span>{galleries.length} {galleries.length === 1 ? "STORY" : "STORIES"}</span>
        </header>
        <div className="admin-panel-content">
          {galleries.length === 0 ? (
            <div className="admin-empty">
              <ImagePlus aria-hidden="true" size={23} strokeWidth={1.2} />
              <p>Your first story is waiting. Create a draft to start building its gallery.</p>
            </div>
          ) : (
            <div className="admin-gallery-list">
              {galleries.map((gallery) => (
                <article className="admin-gallery-row" key={gallery.id}>
                  <button
                    aria-pressed={selectedId === gallery.id}
                    className="gallery-select"
                    disabled={isUploading}
                    onClick={() => {
                      setSelectedId(gallery.id);
                      clearFileQueue();
                      setMessage(null);
                    }}
                    type="button"
                  >
                    <span className="admin-gallery-title">{gallery.title}</span>
                    <span className="admin-gallery-meta">
                      {gallery.category} · {gallery.location || "No location"}
                    </span>
                  </button>
                  <div className="admin-gallery-actions">
                    <span className={`admin-badge${gallery.published ? " published" : ""}`}>
                      {gallery.published ? "Published" : "Draft"}
                    </span>
                    <button
                      className="text-button"
                      disabled={isBusy}
                      onClick={() =>
                        void patchGallery(
                          gallery,
                          { published: !gallery.published },
                          gallery.published ? "Gallery returned to draft." : "Gallery published.",
                        )
                      }
                      type="button"
                    >
                      {gallery.published ? "Unpublish" : "Publish"}
                    </button>
                    <button
                      className="text-button"
                      disabled={isBusy || isUploading}
                      onClick={() => startEditingGallery(gallery)}
                      type="button"
                    >
                      Edit
                    </button>
                    <button
                      aria-label={`Delete ${gallery.title}`}
                      className="text-button admin-gallery-delete"
                      disabled={isBusy || isUploading}
                      onClick={() => void deleteGallery(gallery)}
                      type="button"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {selectedGallery ? (
            <details className="admin-edit-details" id="edit-gallery-details">
              <summary>Edit story details</summary>
              <form className="admin-edit-form" key={selectedGallery.id} onSubmit={updateGallery}>
                <div className="form-field">
                  <label htmlFor="edit-gallery-title">Gallery title *</label>
                  <input
                    defaultValue={selectedGallery.title}
                    id="edit-gallery-title"
                    maxLength={100}
                    name="title"
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-gallery-slug">Page address *</label>
                  <input
                    defaultValue={selectedGallery.slug}
                    id="edit-gallery-slug"
                    maxLength={100}
                    name="slug"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-gallery-category">Category *</label>
                  <select defaultValue={selectedGallery.category} id="edit-gallery-category" name="category">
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
                  <label htmlFor="edit-gallery-location">Location</label>
                  <input
                    defaultValue={selectedGallery.location}
                    id="edit-gallery-location"
                    maxLength={120}
                    name="location"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-gallery-date">Project date</label>
                  <input
                    defaultValue={selectedGallery.shot_at ?? ""}
                    id="edit-gallery-date"
                    name="shotAt"
                    type="date"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-gallery-description">Description</label>
                  <textarea
                    defaultValue={selectedGallery.description}
                    id="edit-gallery-description"
                    maxLength={1000}
                    name="description"
                  />
                </div>
                <button className="admin-button" disabled={isBusy || isUploading} type="submit">
                  {isBusy ? "Saving…" : "Save details"}
                </button>
              </form>
            </details>
          ) : null}

          {selectedGallery ? (
            <details className="admin-gallery-settings">
              <summary>Story settings · {selectedGallery.title}</summary>
              <div className="admin-settings-row">
                <label htmlFor="gallery-layout">Editorial layout</label>
                <select
                  disabled={isBusy || isUploading}
                  id="gallery-layout"
                  onChange={(event) => {
                    const value = event.target.value as GalleryLayout;
                    void patchGallery(
                      selectedGallery,
                      { layoutVariant: value },
                      "Gallery layout saved.",
                    );
                  }}
                  value={selectedGallery.layout_variant}
                >
                  {galleryLayouts.map((layout) => (
                    <option key={layout.value} value={layout.value}>{layout.label}</option>
                  ))}
                </select>
              </div>
              <label className="admin-feature-toggle">
                <input
                  checked={selectedGallery.featured}
                  disabled={isBusy || isUploading}
                  onChange={(event) =>
                    void patchGallery(
                      selectedGallery,
                      { featured: event.target.checked },
                      event.target.checked ? "Story featured on the homepage." : "Story removed from selected work.",
                    )
                  }
                  type="checkbox"
                />
                <span>Feature this story on the homepage</span>
              </label>
              {selectedGallery.featured ? (
                <div className="admin-settings-row">
                  <label htmlFor="featured-position">Homepage sequence</label>
                  <input
                    defaultValue={selectedGallery.featured_position + 1}
                    disabled={isBusy || isUploading}
                    id="featured-position"
                    key={selectedGallery.id}
                    max={501}
                    min={1}
                    onBlur={(event) => {
                      const position = Number(event.currentTarget.value);
                      if (
                        Number.isInteger(position) &&
                        position >= 1 &&
                        position <= 501 &&
                        position !== selectedGallery.featured_position + 1
                      ) {
                        void patchGallery(
                          selectedGallery,
                          { featuredPosition: position - 1 },
                          "Homepage sequence saved.",
                        );
                      }
                    }}
                    type="number"
                  />
                </div>
              ) : null}
            </details>
          ) : null}

          <details className="admin-create-details" id="create-gallery">
            <summary><Plus aria-hidden="true" size={14} /> Create a new story</summary>
          <form className="admin-create-form" onSubmit={createGallery}>
            <div className="admin-subheading">
              <span className="admin-subheading-icon"><Plus size={14} /></span>
              <h3>Create a new story</h3>
            </div>
            <div className="form-field admin-field-wide">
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
            <div className="form-field admin-field-wide">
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
              <label htmlFor="gallery-layout-create">Editorial layout</label>
              <select
                id="gallery-layout-create"
                onChange={(event) => setLayoutVariant(event.target.value as GalleryLayout)}
                value={layoutVariant}
              >
                {galleryLayouts.map((layout) => (
                  <option key={layout.value} value={layout.value}>{layout.label}</option>
                ))}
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
            <div className="form-field admin-field-wide">
              <label htmlFor="gallery-description">A few words about the story</label>
              <textarea
                id="gallery-description"
                maxLength={1000}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What makes this story yours?"
                value={description}
              />
            </div>
            <button className="admin-button" disabled={isBusy || isUploading} type="submit">
              {isBusy ? "Saving draft…" : "Save as draft"} <Plus size={14} />
            </button>
          </form>
          </details>
          <div aria-label="Image storage status" className="admin-studio-storage">
            <div><strong>Portfolio public</strong><span>Optimized WebP</span></div>
            <div><strong>Original masters</strong><span>Private storage</span></div>
          </div>
        </div>
      </aside>

      <main className="admin-studio-content">
        <div
          className="admin-dashboard-view"
          hidden={activeStudioSection === "appearance" || activeStudioSection === "content"}
        >
          <section aria-label="Active gallery" className="admin-story-header">
            <div className="admin-story-heading">
              <p className="eyebrow">
                {selectedGallery ? `ACTIVE STORY · ${selectedGallery.category}` : "STUDIO · GALLERIES"}
              </p>
              <h2>{selectedGallery?.title ?? "Create your first story"}</h2>
              <div className="admin-story-status">
                {selectedGallery ? (
                  <>
                    <span className={`admin-badge${selectedGallery.published ? " published" : ""}`}>
                      {selectedGallery.published ? "Published" : "Draft"}
                    </span>
                    <span>
                      {selectedGallery.gallery_images.length}{" "}
                      {selectedGallery.gallery_images.length === 1 ? "photograph" : "photographs"}
                    </span>
                  </>
                ) : (
                  <span>Save a draft to start adding photographs.</span>
                )}
              </div>
            </div>
            {selectedGallery ? (
              <div className="admin-story-actions">
                <Link
                  className="admin-story-preview"
                  href={`/portfolio/${selectedGallery.slug}?preview=1`}
                  rel="noreferrer"
                  target="_blank"
                >
                  Preview gallery <Eye aria-hidden="true" size={14} />
                </Link>
                <button
                  className="admin-story-publish"
                  disabled={
                    isBusy ||
                    isUploading ||
                    (!selectedGallery.published && selectedGallery.gallery_images.length === 0)
                  }
                  onClick={() =>
                    void patchGallery(
                      selectedGallery,
                      { published: !selectedGallery.published },
                      selectedGallery.published ? "Gallery returned to draft." : "Gallery published.",
                    )
                  }
                  type="button"
                >
                  {selectedGallery.published ? "Unpublish gallery" : "Publish gallery"}
                </button>
              </div>
            ) : null}
          </section>
          <div className="admin-studio-main-content">
      <section
        aria-labelledby="upload-workspace-title"
        className="admin-panel admin-studio-main"
      >
        <header className="admin-panel-header">
          <h2 id="upload-workspace-title">Bulk image upload</h2>
          <span>100 PHOTOGRAPHS · WEBP</span>
        </header>
        <div className="admin-panel-content">
          {selectedGallery ? (
            <>
              <label className="eyebrow" htmlFor="upload-gallery">Add to a story</label>
              <select
                className="admin-select"
                disabled={isUploading}
                id="upload-gallery"
                onChange={(event) => {
                  setSelectedId(event.target.value);
                  clearFileQueue();
                  setMessage(null);
                }}
                value={selectedGallery.id}
              >
                {galleries.map((gallery) => (
                  <option key={gallery.id} value={gallery.id}>{gallery.title}</option>
                ))}
              </select>
              <div className="admin-upload-layout" id="upload-section">
              <form className="admin-upload" onSubmit={uploadPhotos}>
                <h3>Upload to {selectedGallery.title}</h3>
                <p>
                  Add up to {MAX_UPLOAD_QUEUE_ITEMS} JPEG, PNG, WebP or AVIF photographs. Each
                  original stays private; a WebP copy is optimized in your browser and shown publicly.
                </p>
                <label className="admin-select-photos" htmlFor="gallery-files">
                  <Upload aria-hidden="true" size={15} />
                  Select photographs
                </label>
                <label
                  className={`file-drop${isDragOver ? " is-drag-over" : ""}`}
                  htmlFor="gallery-files"
                  onDragEnter={(event) => {
                    event.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={(event) => {
                    if (event.currentTarget === event.target) setIsDragOver(false);
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={onDropFiles}
                >
                  <Upload aria-hidden="true" size={20} strokeWidth={1.3} />
                  <span>Drop photographs here or choose from device</span>
                  <span>JPEG · PNG · WEBP · AVIF · 100 MB EACH</span>
                  <input
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    id="gallery-files"
                    multiple
                    onChange={(event) => {
                      chooseFiles(event.target.files);
                      event.currentTarget.value = "";
                    }}
                    type="file"
                  />
                </label>
                {files.length ? (
                  <div className="upload-queue">
                    <div className="upload-queue-heading">
                      <div>
                        <span className="eyebrow">
                          Batch progress · {uploadedCount} / {files.length} photographs · {totalProgress}%
                        </span>
                        <strong>{files.length} / {MAX_UPLOAD_QUEUE_ITEMS}</strong>
                      </div>
                      <div className="upload-queue-controls">
                        <button
                          className="text-button"
                          disabled={failedCount === 0 || isUploading}
                          onClick={retryFailedUploads}
                          type="button"
                        >
                          Retry failed
                        </button>
                        <button
                          className="text-button"
                          disabled={queuedCount === 0}
                          onClick={cancelWaitingUploads}
                          type="button"
                        >
                          Cancel pending
                        </button>
                      </div>
                    </div>
                    <div
                      aria-label={`Total upload progress ${totalProgress}%`}
                      className="queue-progress"
                      role="progressbar"
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={totalProgress}
                    >
                      <span style={{ width: `${totalProgress}%` }} />
                    </div>
                    {files.map((item, index) => (
                      <article className={`file-list-item status-${item.status}`} key={item.id}>
                        <Image
                          alt=""
                          className="queue-preview"
                          height={56}
                          src={item.previewUrl}
                          unoptimized
                          width={48}
                        />
                        <div className="file-item-fields">
                          <div className="queue-file-heading">
                            <span title={item.file.name}>{item.file.name}</span>
                            <small>{formatBytes(item.file.size)} · {statusLabel(item.status)}</small>
                          </div>
                          <input
                            aria-label={`Alt text for ${item.file.name}`}
                            disabled={item.status === "uploading" || item.status === "optimizing" || item.status === "uploaded"}
                            maxLength={300}
                            onChange={(event) =>
                              updateFiles((current) =>
                                current.map((file) =>
                                  file.id === item.id ? { ...file, altText: event.target.value } : file,
                                ),
                              )
                            }
                            placeholder="Describe this photograph"
                            value={item.altText}
                          />
                          <input
                            aria-label={`Caption for ${item.file.name}`}
                            disabled={item.status === "uploading" || item.status === "optimizing" || item.status === "uploaded"}
                            maxLength={300}
                            onChange={(event) =>
                              updateFiles((current) =>
                                current.map((file) =>
                                  file.id === item.id ? { ...file, caption: event.target.value } : file,
                                ),
                              )
                            }
                            placeholder="Caption (optional)"
                            value={item.caption}
                          />
                          <div
                            aria-label={`${statusLabel(item.status)} ${item.progress}%`}
                            className="queue-item-progress"
                            role="progressbar"
                            aria-valuemax={100}
                            aria-valuemin={0}
                            aria-valuenow={item.progress}
                          >
                            <span style={{ width: `${item.progress}%` }} />
                          </div>
                          {item.error ? <span className="queue-item-error">{item.error}</span> : null}
                          {item.previewError ? <span className="queue-item-error">{item.previewError}</span> : null}
                        </div>
                        {item.status === "failed" || item.status === "cancelled" ? (
                          <button
                            aria-label={`${item.status === "cancelled" ? "Resume" : "Retry"} ${item.file.name}`}
                            className="queue-action"
                            onClick={() => retryUpload(item)}
                            type="button"
                          >
                            <RefreshCw aria-hidden="true" size={14} />
                          </button>
                        ) : null}
                        {item.status !== "uploading" && item.status !== "optimizing" ? (
                          <button
                            aria-label={`Remove ${item.file.name} from upload queue`}
                            className="queue-action"
                            onClick={() => removeQueueItem(item)}
                            type="button"
                          >
                            <Trash2 aria-hidden="true" size={14} />
                          </button>
                        ) : null}
                        {item.status === "queued" ? (
                          <div className="queue-move">
                            <button
                              aria-label={`Move ${item.file.name} up`}
                              disabled={index === 0}
                              onClick={() => movePendingFile(item.id, -1)}
                              type="button"
                            >
                              <ArrowUp aria-hidden="true" size={12} />
                            </button>
                            <button
                              aria-label={`Move ${item.file.name} down`}
                              disabled={index === files.length - 1}
                              onClick={() => movePendingFile(item.id, 1)}
                              type="button"
                            >
                              <ArrowDown aria-hidden="true" size={12} />
                            </button>
                          </div>
                        ) : null}
                      </article>
                    ))}
                    <button
                      className="admin-button"
                      disabled={isUploading || (queuedCount === 0 && failedCount === 0)}
                      type="submit"
                    >
                      {isUploading
                        ? "Processing queue…"
                        : `Upload ${queuedCount + failedCount} photograph${queuedCount + failedCount === 1 ? "" : "s"}`}
                      {!isUploading ? <Upload size={14} /> : null}
                    </button>
                  </div>
                ) : null}
              </form>
              <aside aria-labelledby="optimization-heading" className="upload-optimization" id="optimization-section">
                <h3 id="optimization-heading">Optimization settings</h3>
                <p>Client-side conversion before upload. Originals are never altered or made public.</p>
                <dl className="upload-optimization-facts">
                  <div><dt>Public format</dt><dd>WebP</dd></div>
                  <div><dt>Maximum dimensions</dt><dd>{MAX_IMAGE_DIMENSION} × {MAX_IMAGE_DIMENSION} px</dd></div>
                  <div><dt>Preview thumbnail</dt><dd>420 px</dd></div>
                  <div><dt>Private original</dt><dd>Preserved</dd></div>
                </dl>
                <label htmlFor="webp-quality">
                  WebP quality <output htmlFor="webp-quality">{webpQuality}%</output>
                </label>
                <input
                  aria-describedby="webp-quality-note"
                  className="admin-quality-range"
                  disabled={isUploading || replacingImageId !== null}
                  id="webp-quality"
                  max={MAX_WEBP_QUALITY}
                  min={MIN_WEBP_QUALITY}
                  onChange={(event) => setWebpQuality(Number(event.target.value))}
                  type="range"
                  value={webpQuality}
                />
                <p className="upload-optimization-note" id="webp-quality-note">
                  Quality applies to the next upload or replacement.
                </p>
              </aside>
              </div>
            </>
          ) : (
            <div className="admin-empty admin-empty-upload">
              <ImagePlus aria-hidden="true" size={23} strokeWidth={1.2} />
              <p>Choose photographs now, or create a draft story first. Upload begins once a gallery is saved.</p>
              <label
                className={`file-drop${isDragOver ? " is-drag-over" : ""}`}
                htmlFor="gallery-files"
                onDragEnter={(event) => {
                  event.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={(event) => {
                  if (event.currentTarget === event.target) setIsDragOver(false);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={onDropFiles}
              >
                <Upload aria-hidden="true" size={20} strokeWidth={1.3} />
                <span>Drop photographs here or choose from device</span>
                <span>JPEG · PNG · WEBP · AVIF · 100 MB EACH</span>
                <input
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  id="gallery-files"
                  multiple
                  onChange={(event) => {
                    chooseFiles(event.target.files);
                    event.currentTarget.value = "";
                  }}
                  type="file"
                />
              </label>
              {files.length ? (
                <p aria-live="polite" className="admin-staged-photographs">
                  {files.length} photograph{files.length === 1 ? "" : "s"} selected. Create a draft to review and upload.
                </p>
              ) : null}
              <button className="admin-button" onClick={startNewGallery} type="button">
                <Plus aria-hidden="true" size={14} />
                Create a draft gallery
              </button>
            </div>
          )}
          {cleanupPending ? (
            <div className="cleanup-retry">
              <p>Some storage files still need cleanup.</p>
              <button
                className="text-button"
                disabled={isBusy}
                onClick={() => void retryStorageCleanup()}
                type="button"
              >
                Retry cleanup <RefreshCw aria-hidden="true" size={13} />
              </button>
            </div>
          ) : null}
          {message ? (
            <p className={`admin-message${message.error ? " is-error" : ""}`} role={message.error ? "alert" : "status"}>
              {message.text}
            </p>
          ) : null}
        </div>
      </section>
      {renderImageSequence()}
          </div>
        </div>
        {appearanceOpened ? (
          <section
            aria-label="Site appearance"
            className="admin-appearance-view"
            hidden={activeStudioSection !== "appearance"}
            id="site-appearance"
          >
            {appearanceContent}
          </section>
        ) : null}
        {contentOpened ? (
          <section
            aria-label="Site content"
            className="admin-appearance-view"
            hidden={activeStudioSection !== "content"}
            id="site-content"
          >
            {siteContent}
          </section>
        ) : null}
      </main>
    </div>
  );
}
