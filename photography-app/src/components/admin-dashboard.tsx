"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  FileText,
  FolderOpen,
  GripVertical,
  ImagePlus,
  LayoutGrid,
  Palette,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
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
  uploadSignedStorageFile,
  type SignedStorageUpload,
} from "@/lib/supabase/tus-upload";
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
  endpoint?: string;
  original?: SignedStorageUpload;
  optimized?: SignedStorageUpload;
};

const galleryCategories = [
  "Portrait",
  "Fashion",
  "Wedding",
  "Event",
  "Commercial",
  "Product",
  "Lifestyle",
  "Travel & landscape",
] as const;

async function responseJson(response: Response): Promise<ApiResult> {
  return response.json().catch(() => ({})) as Promise<ApiResult>;
}

async function sendJson(
  url: string,
  method: "POST" | "PUT",
  body: object,
): Promise<ApiResult> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await responseJson(response);
  if (!response.ok) {
    throw new Error(result.error ?? `Upload request failed (${response.status}).`);
  }
  return result;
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
  const [gallerySearch, setGallerySearch] = useState("");

  // Top-level studio navigation
  const [activeWorkspace, setActiveWorkspace] = useState<"galleries" | "appearance" | "content">(
    "galleries",
  );
  const [appearanceOpened, setAppearanceOpened] = useState(false);
  const [contentOpened, setContentOpened] = useState(false);

  // Story workspace sub-tab
  const [galleryTab, setGalleryTab] = useState<"plates" | "upload">(
    (initialGalleries[0]?.gallery_images.length ?? 0) > 0 ? "plates" : "upload",
  );

  // Drawers
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [inspectingImageId, setInspectingImageId] = useState<string | null>(null);

  // Create story form state
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [category, setCategory] = useState<string>("Portrait");
  const [location, setLocation] = useState("");
  const [shotAt, setShotAt] = useState("");
  const [description, setDescription] = useState("");
  const [layoutVariant, setLayoutVariant] = useState<GalleryLayout>("editorial-masonry");

  // Upload queue state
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

  // Plates sequence & editing state
  const [orderDraft, setOrderDraft] = useState<{ galleryId: string; ids: string[] } | null>(null);
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);
  const [sequenceView, setSequenceView] = useState<"grid" | "rhythm">("grid");
  const [metadataDrafts, setMetadataDrafts] = useState<
    Record<string, { altText: string; caption: string }>
  >({});
  const [metadataSavingId, setMetadataSavingId] = useState<string | null>(null);
  const [cropSavingId, setCropSavingId] = useState<string | null>(null);
  const [cropDrafts, setCropDrafts] = useState<Record<string, CropPosition>>({});
  const [replacingImageId, setReplacingImageId] = useState<string | null>(null);
  const [replacementProgress, setReplacementProgress] = useState(0);

  const selectedGallery = galleries.find((gallery) => gallery.id === selectedId);
  const filteredGalleries = gallerySearch.trim()
    ? galleries.filter((gallery) => {
        const query = gallerySearch.trim().toLowerCase();
        return (
          gallery.title.toLowerCase().includes(query) ||
          gallery.category.toLowerCase().includes(query) ||
          gallery.location.toLowerCase().includes(query)
        );
      })
    : galleries;

  const persistedImages = selectedGallery
    ? [...selectedGallery.gallery_images].sort((a, b) => a.position - b.position)
    : [];
  const persistedIds = persistedImages.map((image) => image.id);
  const displayedIds = orderDraft?.galleryId === selectedId ? orderDraft.ids : persistedIds;
  const imageById = new Map(persistedImages.map((image) => [image.id, image]));
  const displayedImages = displayedIds
    .map((id) => imageById.get(id))
    .filter((image): image is GalleryImage => Boolean(image));
  const inspectedImage = inspectingImageId
    ? displayedImages.find((image) => image.id === inspectingImageId) ?? null
    : null;
  const orderIsDirty =
    displayedIds.length !== persistedIds.length ||
    displayedIds.some((id, index) => id !== persistedIds[index]);

  const totalProgress = files.length
    ? Math.round(files.reduce((total, item) => total + item.progress, 0) / files.length)
    : 0;
  const uploadedCount = files.filter((item) => item.status === "uploaded").length;
  const queuedCount = files.filter((item) => item.status === "queued").length;
  const failedCount = files.filter((item) => item.status === "failed").length;
  const activeQueueCount = files.filter((item) => item.status !== "uploaded").length;

  useEffect(() => {
    return () => {
      filesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  useEffect(() => {
    if (!isCreateOpen && !isEditOpen && !inspectingImageId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (inspectingImageId) setInspectingImageId(null);
      else if (isEditOpen) setIsEditOpen(false);
      else if (isCreateOpen) setIsCreateOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCreateOpen, isEditOpen, inspectingImageId]);

  function selectGallery(gallery: Gallery, preferredTab?: "plates" | "upload") {
    if (isUploading) return;
    setSelectedId(gallery.id);
    clearFileQueue();
    setMessage(null);
    setInspectingImageId(null);
    setIsEditOpen(false);
    setGalleryTab(preferredTab ?? (gallery.gallery_images.length > 0 ? "plates" : "upload"));
  }

  function openCreateDrawer() {
    setActiveWorkspace("galleries");
    setIsEditOpen(false);
    setInspectingImageId(null);
    setIsCreateOpen(true);
  }

  function openEditDrawer(gallery: Gallery) {
    if (gallery.id !== selectedId) {
      selectGallery(gallery);
    }
    setIsCreateOpen(false);
    setInspectingImageId(null);
    setIsEditOpen(true);
  }

  function openAppearance() {
    setAppearanceOpened(true);
    setActiveWorkspace("appearance");
  }

  function openSiteContent() {
    setContentOpened(true);
    setActiveWorkspace("content");
  }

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
      setGalleryTab("upload");
      setIsCreateOpen(false);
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
    let uploadedNow = 0;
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
          const uploadMetadata = {
            uploadRequestId: currentMetadata.id,
            originalName: currentMetadata.file.name,
            originalContentType: currentMetadata.file.type,
            originalSize: currentMetadata.file.size,
            optimizedSize: optimized.size,
          };
          const ticket = await sendJson(
            `/api/admin/galleries/${galleryId}/uploads`,
            "POST",
            uploadMetadata,
          );
          if (!ticket.endpoint || !ticket.original || !ticket.optimized) {
            throw new Error("The server did not prepare secure storage uploads.");
          }

          const totalBytes = currentMetadata.file.size + optimized.size;
          let originalBytesUploaded = 0;
          let optimizedBytesUploaded = 0;
          const updateUploadProgress = () => {
            const uploadedBytes = originalBytesUploaded + optimizedBytesUploaded;
            const progress = 45 + Math.round((uploadedBytes / totalBytes) * 45);
            updateFiles((current) =>
              current.map((item) =>
                item.id === currentItem.id ? { ...item, progress } : item,
              ),
            );
          };
          await uploadSignedStorageFile(
            ticket.endpoint,
            ticket.original,
            currentMetadata.file,
            (bytesUploaded) => {
              originalBytesUploaded = Math.min(bytesUploaded, currentMetadata.file.size);
              updateUploadProgress();
            },
          );
          originalBytesUploaded = currentMetadata.file.size;
          updateUploadProgress();
          await uploadSignedStorageFile(
            ticket.endpoint,
            ticket.optimized,
            optimized,
            (bytesUploaded) => {
              optimizedBytesUploaded = Math.min(bytesUploaded, optimized.size);
              updateUploadProgress();
            },
          );
          optimizedBytesUploaded = optimized.size;
          updateUploadProgress();

          updateFiles((current) =>
            current.map((item) =>
              item.id === currentItem.id ? { ...item, progress: 95 } : item,
            ),
          );
          const result = await sendJson(
            `/api/admin/galleries/${galleryId}/images`,
            "POST",
            {
              ...uploadMetadata,
              altText: currentMetadata.altText.trim(),
              caption: currentMetadata.caption.trim(),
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
          uploadedNow += 1;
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
          if (error instanceof Error && error.message.toLowerCase().includes("cleanup")) {
            setCleanupPending(true);
          }
        }
      }
      if (uploadedNow > 0) {
        try {
          await refreshGalleries();
          setMessage({
            error: failedNow > 0,
            text: `${uploadedNow} photograph${uploadedNow === 1 ? "" : "s"} uploaded.${failedNow ? ` ${failedNow} need attention; retry them from the queue.` : ""}`,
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
          item.id === gallery.id ? ({ ...item, ...result.gallery } as Gallery) : item,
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

      const nextGallery = galleries.find((item) => item.id !== gallery.id);
      setGalleries((current) => current.filter((item) => item.id !== gallery.id));
      if (selectedId === gallery.id) {
        setSelectedId(nextGallery?.id ?? "");
        clearFileQueue();
        setIsEditOpen(false);
        setInspectingImageId(null);
      }
      setOrderDraft((current) => (current?.galleryId === gallery.id ? null : current));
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
      const uploadMetadata = {
        uploadRequestId: crypto.randomUUID(),
        originalName: file.name,
        originalContentType: file.type,
        originalSize: file.size,
        optimizedSize: optimized.size,
      };
      const ticket = await sendJson(
        `/api/admin/galleries/${gallery.id}/uploads`,
        "POST",
        { ...uploadMetadata, imageId: image.id },
      );
      if (!ticket.endpoint || !ticket.original || !ticket.optimized) {
        throw new Error("The server did not prepare secure storage uploads.");
      }

      const totalBytes = file.size + optimized.size;
      let originalBytesUploaded = 0;
      let optimizedBytesUploaded = 0;
      const updateUploadProgress = () => {
        const uploadedBytes = originalBytesUploaded + optimizedBytesUploaded;
        setReplacementProgress(45 + Math.round((uploadedBytes / totalBytes) * 45));
      };
      await uploadSignedStorageFile(
        ticket.endpoint,
        ticket.original,
        file,
        (bytesUploaded) => {
          originalBytesUploaded = Math.min(bytesUploaded, file.size);
          updateUploadProgress();
        },
      );
      originalBytesUploaded = file.size;
      updateUploadProgress();
      await uploadSignedStorageFile(
        ticket.endpoint,
        ticket.optimized,
        optimized,
        (bytesUploaded) => {
          optimizedBytesUploaded = Math.min(bytesUploaded, optimized.size);
          updateUploadProgress();
        },
      );
      optimizedBytesUploaded = optimized.size;
      updateUploadProgress();

      setReplacementProgress(95);
      const result = await sendJson(
        `/api/admin/galleries/${gallery.id}/images/${image.id}`,
        "PUT",
        {
          ...uploadMetadata,
          altText: metadata.altText,
          caption: metadata.caption,
        },
      );
      if (!result.replaced) {
        if (result.cleanupPending) setCleanupPending(true);
        throw new Error(result.error ?? "Photograph replacement did not complete.");
      }
      await refreshGalleries();
      setReplacementProgress(100);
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
      if (inspectingImageId === image.id) setInspectingImageId(null);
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

  function renderUploadWorkspace(story: Gallery) {
    return (
      <div className="studio-upload-grid" id="upload-section">
        <form className="studio-card studio-upload-form" onSubmit={uploadPhotos}>
          <div className="studio-card-header">
            <div>
              <h3>Add photographs to {story.title}</h3>
              <p>
                Queue up to {MAX_UPLOAD_QUEUE_ITEMS} JPEG, PNG, WebP, or AVIF files. Originals stay private;
                browser-optimized WebP copies are published.
              </p>
            </div>
            <label className="studio-btn studio-btn-primary" htmlFor="gallery-files">
              <Upload aria-hidden="true" size={15} />
              Select files
            </label>
          </div>

          <label
            className={`studio-dropzone${isDragOver ? " is-drag-over" : ""}`}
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
            <Upload aria-hidden="true" size={22} strokeWidth={1.4} />
            <strong>Drop photographs here or click to browse</strong>
            <span>JPEG · PNG · WebP · AVIF · Up to 100 MB each</span>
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

          {files.length > 0 ? (
            <div className="studio-queue">
              <div className="studio-queue-header">
                <div>
                  <strong>
                    Batch queue · {uploadedCount} / {files.length} uploaded ({totalProgress}%)
                  </strong>
                  <span>{files.length} / {MAX_UPLOAD_QUEUE_ITEMS} files</span>
                </div>
                <div className="studio-queue-actions">
                  <button
                    className="studio-link-btn"
                    disabled={failedCount === 0 || isUploading}
                    onClick={retryFailedUploads}
                    type="button"
                  >
                    Retry failed
                  </button>
                  <button
                    className="studio-link-btn"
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
                className="studio-progress-track"
                role="progressbar"
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={totalProgress}
              >
                <span style={{ width: `${totalProgress}%` }} />
              </div>

              <div className="studio-queue-list">
                {files.map((item, index) => (
                  <article className={`studio-queue-item status-${item.status}`} key={item.id}>
                    <Image
                      alt=""
                      className="studio-queue-thumb"
                      height={64}
                      src={item.previewUrl}
                      unoptimized
                      width={56}
                    />
                    <div className="studio-queue-fields">
                      <div className="studio-queue-meta">
                        <span className="studio-queue-filename" title={item.file.name}>{item.file.name}</span>
                        <span className="studio-queue-status">
                          {formatBytes(item.file.size)} · {statusLabel(item.status)}
                        </span>
                      </div>
                      <div className="studio-queue-inputs">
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
                          placeholder="Alt text (required)"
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
                      </div>
                      <div
                        aria-label={`${statusLabel(item.status)} ${item.progress}%`}
                        className="studio-progress-track is-thin"
                        role="progressbar"
                        aria-valuemax={100}
                        aria-valuemin={0}
                        aria-valuenow={item.progress}
                      >
                        <span style={{ width: `${item.progress}%` }} />
                      </div>
                      {item.error ? <p className="studio-field-error">{item.error}</p> : null}
                      {item.previewError ? <p className="studio-field-error">{item.previewError}</p> : null}
                    </div>
                    <div className="studio-queue-item-controls">
                      {item.status === "queued" ? (
                        <div className="studio-move-pair">
                          <button
                            aria-label={`Move ${item.file.name} up`}
                            className="studio-icon-btn"
                            disabled={index === 0}
                            onClick={() => movePendingFile(item.id, -1)}
                            type="button"
                          >
                            <ArrowUp aria-hidden="true" size={14} />
                          </button>
                          <button
                            aria-label={`Move ${item.file.name} down`}
                            className="studio-icon-btn"
                            disabled={index === files.length - 1}
                            onClick={() => movePendingFile(item.id, 1)}
                            type="button"
                          >
                            <ArrowDown aria-hidden="true" size={14} />
                          </button>
                        </div>
                      ) : null}
                      {item.status === "failed" || item.status === "cancelled" ? (
                        <button
                          aria-label={`${item.status === "cancelled" ? "Resume" : "Retry"} ${item.file.name}`}
                          className="studio-icon-btn"
                          onClick={() => retryUpload(item)}
                          type="button"
                        >
                          <RefreshCw aria-hidden="true" size={14} />
                        </button>
                      ) : null}
                      {item.status !== "uploading" && item.status !== "optimizing" ? (
                        <button
                          aria-label={`Remove ${item.file.name} from upload queue`}
                          className="studio-icon-btn is-danger"
                          onClick={() => removeQueueItem(item)}
                          type="button"
                        >
                          <Trash2 aria-hidden="true" size={14} />
                        </button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>

              <div className="studio-queue-footer">
                <button
                  className="studio-btn studio-btn-primary"
                  disabled={isUploading || (queuedCount === 0 && failedCount === 0)}
                  type="submit"
                >
                  <Upload aria-hidden="true" size={15} />
                  {isUploading
                    ? "Processing queue…"
                    : `Upload ${queuedCount + failedCount} photograph${queuedCount + failedCount === 1 ? "" : "s"}`}
                </button>
              </div>
            </div>
          ) : null}
        </form>

        <aside aria-labelledby="optimization-heading" className="studio-card studio-optimization-card" id="optimization-section">
          <h3 id="optimization-heading">WebP &amp; storage</h3>
          <p>Converted client-side before upload. Original masters remain private and untouched.</p>
          <dl className="studio-facts-list">
            <div><dt>Public format</dt><dd>WebP</dd></div>
            <div><dt>Max dimensions</dt><dd>{MAX_IMAGE_DIMENSION} × {MAX_IMAGE_DIMENSION} px</dd></div>
            <div><dt>Admin preview</dt><dd>420 px</dd></div>
            <div><dt>Original bucket</dt><dd>Private</dd></div>
          </dl>
          <div className="studio-range-field">
            <label htmlFor="webp-quality">
              <span>WebP quality</span>
              <output htmlFor="webp-quality">{webpQuality}%</output>
            </label>
            <input
              aria-describedby="webp-quality-note"
              disabled={isUploading || replacingImageId !== null}
              id="webp-quality"
              max={MAX_WEBP_QUALITY}
              min={MIN_WEBP_QUALITY}
              onChange={(event) => setWebpQuality(Number(event.target.value))}
              type="range"
              value={webpQuality}
            />
            <small id="webp-quality-note">Applies to new uploads and plate replacements.</small>
          </div>
        </aside>
      </div>
    );
  }

  function renderPlatesWorkspace(story: Gallery) {
    return (
      <section aria-labelledby="gallery-plates-title" className="studio-card studio-plates-section" id="reorder-section">
        <header className="studio-plates-toolbar">
          <div className="studio-plates-toolbar-left">
            <div>
              <h3 id="gallery-plates-title">Gallery sequence</h3>
              <p>Drag cards or use arrows to reorder. Save when you are happy with the flow.</p>
            </div>
            <div aria-label="Gallery plates view" className="studio-segmented" role="tablist">
              <button
                aria-controls="gallery-plates-panel"
                aria-selected={sequenceView === "grid"}
                id="gallery-grid-tab"
                onClick={() => setSequenceView("grid")}
                role="tab"
                type="button"
              >
                Grid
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
          </div>

          <div className="studio-order-controls">
            <span className={`studio-order-status${orderIsDirty ? " is-dirty" : ""}`} role="status">
              {orderIsDirty ? "Unsaved order" : `${displayedImages.length} ${displayedImages.length === 1 ? "plate" : "plates"}`}
            </span>
            {orderIsDirty ? (
              <>
                <button
                  className="studio-btn studio-btn-ghost"
                  disabled={isBusy || isUploading}
                  onClick={discardImageOrder}
                  type="button"
                >
                  Discard
                </button>
                <button
                  className="studio-btn studio-btn-primary"
                  disabled={isBusy || isUploading}
                  onClick={() => void saveImageOrder()}
                  type="button"
                >
                  {isBusy ? "Saving…" : "Save order"}
                </button>
              </>
            ) : null}
          </div>
        </header>

        {displayedImages.length > 0 ? (
          <div
            aria-labelledby={sequenceView === "grid" ? "gallery-grid-tab" : "gallery-rhythm-tab"}
            className={`studio-plates-grid${sequenceView === "rhythm" ? " is-rhythm" : ""}`}
            id="gallery-plates-panel"
            role="tabpanel"
          >
            {displayedImages.map((image, index) => {
              const crop = cropForImage(image);
              const isCover = story.cover_image === image.public_path;

              return (
                <article
                  aria-label={`Photograph ${index + 1}: ${image.alt_text}`}
                  className={`studio-plate-card${draggedImageId === image.id ? " is-dragging" : ""}${isCover ? " is-cover" : ""}`}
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
                  <div className="studio-plate-media">
                    {image.admin_image_error ? (
                      <span
                        aria-label="Secure image preview unavailable"
                        className="studio-plate-error"
                        role="img"
                      >
                        Preview unavailable
                      </span>
                    ) : (
                      <Image
                        alt=""
                        className="studio-plate-img"
                        height={330}
                        src={image.admin_image_url ?? image.image_url}
                        style={{ objectPosition: cropPositionStyle(crop) }}
                        width={440}
                      />
                    )}
                    <span className="studio-plate-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {isCover ? <span className="studio-plate-cover-pill">Cover</span> : null}
                    <span aria-hidden="true" className="studio-plate-grip">
                      <GripVertical size={16} />
                    </span>
                  </div>

                  <div className="studio-plate-body">
                    <p className="studio-plate-alt" title={image.alt_text}>
                      {image.alt_text}
                    </p>
                    {image.caption ? (
                      <p className="studio-plate-caption" title={image.caption}>
                        {image.caption}
                      </p>
                    ) : null}

                    <div className="studio-plate-actions">
                      <button
                        className="studio-btn studio-btn-secondary studio-btn-sm"
                        onClick={() => setInspectingImageId(image.id)}
                        type="button"
                      >
                        <SlidersHorizontal aria-hidden="true" size={13} />
                        Edit &amp; crop
                      </button>
                      <button
                        className={`studio-btn studio-btn-sm${isCover ? " studio-btn-active" : " studio-btn-ghost"}`}
                        disabled={isBusy || isCover}
                        onClick={() =>
                          void patchGallery(
                            story,
                            { coverImageId: image.id },
                            "Gallery cover updated.",
                          )
                        }
                        type="button"
                      >
                        {isCover ? "Cover" : "Set cover"}
                      </button>
                      <div className="studio-move-pair">
                        <button
                          aria-label={`Move photograph ${index + 1} up`}
                          className="studio-icon-btn"
                          disabled={isBusy || index === 0}
                          onClick={() =>
                            reorderImage(image.id, displayedImages[index - 1]?.id ?? image.id)
                          }
                          type="button"
                        >
                          <ArrowUp aria-hidden="true" size={14} />
                        </button>
                        <button
                          aria-label={`Move photograph ${index + 1} down`}
                          className="studio-icon-btn"
                          disabled={isBusy || index === displayedImages.length - 1}
                          onClick={() =>
                            reorderImage(image.id, displayedImages[index + 1]?.id ?? image.id)
                          }
                          type="button"
                        >
                          <ArrowDown aria-hidden="true" size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="studio-empty-state">
            <ImagePlus aria-hidden="true" size={26} strokeWidth={1.3} />
            <h4>No photographs in this story yet</h4>
            <p>Upload your first plates to arrange the sequence and choose a cover.</p>
            <button
              className="studio-btn studio-btn-primary"
              onClick={() => setGalleryTab("upload")}
              type="button"
            >
              <Upload aria-hidden="true" size={15} />
              Upload photographs
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="studio-shell">
      <header className="studio-topbar">
        <div className="studio-topbar-left">
          <Link className="wordmark" href="/" aria-label={`${siteName} home`}>
            {brandLogoSrc ? (
              <SiteBrandImage className="wordmark-logo-image" src={brandLogoSrc} />
            ) : (
              <span className="wordmark-name">{SITE_BRAND_MARK}</span>
            )}
            <span className="wordmark-note">STUDIO</span>
          </Link>
        </div>

        <nav aria-label="Studio workspace" className="studio-primary-tabs" role="tablist">
          <button
            aria-selected={activeWorkspace === "galleries"}
            className={`studio-primary-tab${activeWorkspace === "galleries" ? " is-active" : ""}`}
            onClick={() => setActiveWorkspace("galleries")}
            role="tab"
            type="button"
          >
            <LayoutGrid aria-hidden="true" size={16} />
            <span>Galleries</span>
            <small>{galleries.length}</small>
          </button>
          <button
            aria-selected={activeWorkspace === "appearance"}
            className={`studio-primary-tab${activeWorkspace === "appearance" ? " is-active" : ""}`}
            onClick={openAppearance}
            role="tab"
            type="button"
          >
            <Palette aria-hidden="true" size={16} />
            <span>Appearance</span>
          </button>
          <button
            aria-selected={activeWorkspace === "content"}
            className={`studio-primary-tab${activeWorkspace === "content" ? " is-active" : ""}`}
            onClick={openSiteContent}
            role="tab"
            type="button"
          >
            <FileText aria-hidden="true" size={16} />
            <span>Site content</span>
          </button>
        </nav>

        <div className="studio-topbar-right">
          <a className="studio-link-btn" href="/" rel="noreferrer" target="_blank">
            View portfolio ↗
          </a>
          <form action={signOut}>
            <button className="studio-btn studio-btn-ghost studio-btn-sm" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </header>

      {(message || cleanupPending) ? (
        <div className="studio-alerts">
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
          {cleanupPending ? (
            <div className="studio-alert is-warning">
              <span>Some replaced or deleted storage files still need cleanup.</span>
              <button
                className="studio-btn studio-btn-secondary studio-btn-sm"
                disabled={isBusy}
                onClick={() => void retryStorageCleanup()}
                type="button"
              >
                <RefreshCw aria-hidden="true" size={13} />
                Retry cleanup
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className="studio-galleries-layout"
        hidden={activeWorkspace !== "galleries"}
      >
        <aside aria-label="Stories" className="studio-sidebar">
          <div className="studio-sidebar-header">
            <div>
              <h2>Stories</h2>
              <span>{galleries.length} {galleries.length === 1 ? "gallery" : "galleries"}</span>
            </div>
            <button
              className="studio-btn studio-btn-primary studio-btn-sm"
              onClick={openCreateDrawer}
              type="button"
            >
              <Plus aria-hidden="true" size={14} />
              New story
            </button>
          </div>

          {galleries.length > 4 ? (
            <label className="studio-search">
              <Search aria-hidden="true" size={14} />
              <input
                aria-label="Filter stories"
                onChange={(event) => setGallerySearch(event.target.value)}
                placeholder="Filter by title or category…"
                type="search"
                value={gallerySearch}
              />
            </label>
          ) : null}

          <div className="studio-story-list">
            {galleries.length === 0 ? (
              <div className="studio-sidebar-empty">
                <FolderOpen aria-hidden="true" size={22} strokeWidth={1.3} />
                <p>No stories yet. Create your first draft gallery to begin.</p>
              </div>
            ) : filteredGalleries.length === 0 ? (
              <div className="studio-sidebar-empty">
                <p>No stories match &ldquo;{gallerySearch}&rdquo;.</p>
              </div>
            ) : (
              filteredGalleries.map((gallery) => {
                const isSelected = selectedId === gallery.id;
                return (
                  <button
                    aria-current={isSelected ? "true" : undefined}
                    className={`studio-story-item${isSelected ? " is-selected" : ""}`}
                    disabled={isUploading}
                    key={gallery.id}
                    onClick={() => selectGallery(gallery)}
                    type="button"
                  >
                    <div className="studio-story-item-top">
                      <span className="studio-story-item-title">{gallery.title}</span>
                      <span className={`studio-badge${gallery.published ? " is-published" : ""}`}>
                        {gallery.published ? "Published" : "Draft"}
                      </span>
                    </div>
                    <div className="studio-story-item-meta">
                      <span>{gallery.category}{gallery.location ? ` · ${gallery.location}` : ""}</span>
                      <span>{gallery.gallery_images.length}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div aria-label="Image storage status" className="studio-storage-foot">
            <div><strong>Portfolio public</strong><span>Optimized WebP</span></div>
            <div><strong>Original masters</strong><span>Private storage</span></div>
          </div>
        </aside>

        <main className="studio-stage">
          {selectedGallery ? (
            <>
              <header className="studio-stage-header">
                <div className="studio-stage-title">
                  <div className="studio-stage-eyebrow">
                    <span>{selectedGallery.category}</span>
                    {selectedGallery.location ? <span>· {selectedGallery.location}</span> : null}
                    {selectedGallery.shot_at ? <span>· {selectedGallery.shot_at}</span> : null}
                  </div>
                  <h1>{selectedGallery.title}</h1>
                  <div className="studio-stage-pills">
                    <span className={`studio-badge${selectedGallery.published ? " is-published" : ""}`}>
                      {selectedGallery.published ? "Published" : "Draft"}
                    </span>
                    <span className="studio-meta-text">
                      {selectedGallery.gallery_images.length}{" "}
                      {selectedGallery.gallery_images.length === 1 ? "photograph" : "photographs"}
                    </span>
                    {selectedGallery.featured ? (
                      <span className="studio-badge is-featured">
                        <Sparkles aria-hidden="true" size={12} />
                        Featured #{selectedGallery.featured_position + 1}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="studio-stage-actions">
                  <button
                    className="studio-btn studio-btn-secondary"
                    disabled={isBusy || isUploading}
                    onClick={() => openEditDrawer(selectedGallery)}
                    type="button"
                  >
                    <SlidersHorizontal aria-hidden="true" size={14} />
                    Edit details
                  </button>
                  <Link
                    className="studio-btn studio-btn-ghost"
                    href={`/portfolio/${selectedGallery.slug}?preview=1`}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <Eye aria-hidden="true" size={14} />
                    Preview
                  </Link>
                  <button
                    aria-label={`Delete ${selectedGallery.title}`}
                    className="studio-btn studio-btn-ghost is-danger"
                    disabled={isBusy || isUploading}
                    onClick={() => void deleteGallery(selectedGallery)}
                    type="button"
                  >
                    <Trash2 aria-hidden="true" size={14} />
                  </button>
                  <button
                    className="studio-btn studio-btn-primary"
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
                    {selectedGallery.published ? "Unpublish" : "Publish"}
                  </button>
                </div>
              </header>

              <div aria-label="Gallery workspace tabs" className="studio-subtabs" role="tablist">
                <button
                  aria-selected={galleryTab === "plates"}
                  className={`studio-subtab${galleryTab === "plates" ? " is-active" : ""}`}
                  onClick={() => setGalleryTab("plates")}
                  role="tab"
                  type="button"
                >
                  Plates &amp; Sequence
                  <small>{displayedImages.length}</small>
                </button>
                <button
                  aria-selected={galleryTab === "upload"}
                  className={`studio-subtab${galleryTab === "upload" ? " is-active" : ""}`}
                  onClick={() => setGalleryTab("upload")}
                  role="tab"
                  type="button"
                >
                  Upload Photographs
                  {activeQueueCount > 0 ? <small className="is-accent">{activeQueueCount}</small> : null}
                </button>
              </div>

              <div className="studio-stage-body">
                {galleryTab === "plates"
                  ? renderPlatesWorkspace(selectedGallery)
                  : renderUploadWorkspace(selectedGallery)}
              </div>
            </>
          ) : (
            <div className="studio-card studio-empty-stage">
              <ImagePlus aria-hidden="true" size={30} strokeWidth={1.3} />
              <h1>Create your first story</h1>
              <p>
                Save a draft gallery to start organizing photographs, or stage files here first and
                save the draft afterwards.
              </p>
              <label
                className={`studio-dropzone${isDragOver ? " is-drag-over" : ""}`}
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
                <strong>Drop photographs here or choose from device</strong>
                <span>JPEG · PNG · WebP · AVIF · 100 MB each</span>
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
              {files.length > 0 ? (
                <p aria-live="polite" className="studio-staged-note">
                  {files.length} photograph{files.length === 1 ? "" : "s"} staged. Create a draft to review and upload.
                </p>
              ) : null}
              <button className="studio-btn studio-btn-primary" onClick={openCreateDrawer} type="button">
                <Plus aria-hidden="true" size={15} />
                Create a draft gallery
              </button>
            </div>
          )}
        </main>
      </div>

      {appearanceOpened ? (
        <section
          aria-label="Site appearance"
          className="studio-full-view"
          hidden={activeWorkspace !== "appearance"}
          id="site-appearance"
        >
          {appearanceContent}
        </section>
      ) : null}

      {contentOpened ? (
        <section
          aria-label="Site content"
          className="studio-full-view"
          hidden={activeWorkspace !== "content"}
          id="site-content"
        >
          {siteContent}
        </section>
      ) : null}

      {/* Create Story Drawer */}
      {isCreateOpen ? (
        <div
          className="studio-drawer-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsCreateOpen(false);
          }}
        >
          <aside aria-labelledby="create-drawer-title" aria-modal="true" className="studio-drawer" role="dialog">
            <header className="studio-drawer-header">
              <div>
                <p className="eyebrow">New story</p>
                <h2 id="create-drawer-title">Create a draft gallery</h2>
              </div>
              <button
                aria-label="Close create gallery drawer"
                className="studio-icon-btn"
                onClick={() => setIsCreateOpen(false)}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </header>
            <form className="studio-drawer-body studio-form-grid" onSubmit={createGallery}>
              <div className="studio-field is-full">
                <label htmlFor="gallery-title">Gallery title *</label>
                <input
                  autoFocus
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
              <div className="studio-field is-full">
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
              <div className="studio-field">
                <label htmlFor="gallery-category">Category *</label>
                <select id="gallery-category" onChange={(event) => setCategory(event.target.value)} value={category}>
                  {galleryCategories.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="studio-field">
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
              <div className="studio-field">
                <label htmlFor="gallery-location">Location</label>
                <input
                  id="gallery-location"
                  maxLength={120}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="e.g. Provence, France"
                  value={location}
                />
              </div>
              <div className="studio-field">
                <label htmlFor="gallery-date">Project date</label>
                <input
                  id="gallery-date"
                  onChange={(event) => setShotAt(event.target.value)}
                  type="date"
                  value={shotAt}
                />
              </div>
              <div className="studio-field is-full">
                <label htmlFor="gallery-description">Description</label>
                <textarea
                  id="gallery-description"
                  maxLength={1000}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What makes this story yours?"
                  rows={4}
                  value={description}
                />
              </div>
              <div className="studio-drawer-footer is-full">
                <button
                  className="studio-btn studio-btn-ghost"
                  onClick={() => setIsCreateOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button className="studio-btn studio-btn-primary" disabled={isBusy || isUploading} type="submit">
                  {isBusy ? "Saving draft…" : "Save as draft"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      ) : null}

      {/* Edit Story Details & Settings Drawer */}
      {isEditOpen && selectedGallery ? (
        <div
          className="studio-drawer-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsEditOpen(false);
          }}
        >
          <aside aria-labelledby="edit-drawer-title" aria-modal="true" className="studio-drawer" role="dialog">
            <header className="studio-drawer-header">
              <div>
                <p className="eyebrow">Story settings</p>
                <h2 id="edit-drawer-title">{selectedGallery.title}</h2>
              </div>
              <button
                aria-label="Close story settings drawer"
                className="studio-icon-btn"
                onClick={() => setIsEditOpen(false)}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </header>
            <div className="studio-drawer-body">
              <section className="studio-drawer-section">
                <h3>Story details</h3>
                <form className="studio-form-grid" key={selectedGallery.id} onSubmit={updateGallery}>
                  <div className="studio-field is-full">
                    <label htmlFor="edit-gallery-title">Gallery title *</label>
                    <input
                      defaultValue={selectedGallery.title}
                      id="edit-gallery-title"
                      maxLength={100}
                      name="title"
                      required
                    />
                  </div>
                  <div className="studio-field is-full">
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
                  <div className="studio-field">
                    <label htmlFor="edit-gallery-category">Category *</label>
                    <select defaultValue={selectedGallery.category} id="edit-gallery-category" name="category">
                      {galleryCategories.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </div>
                  <div className="studio-field">
                    <label htmlFor="edit-gallery-date">Project date</label>
                    <input
                      defaultValue={selectedGallery.shot_at ?? ""}
                      id="edit-gallery-date"
                      name="shotAt"
                      type="date"
                    />
                  </div>
                  <div className="studio-field is-full">
                    <label htmlFor="edit-gallery-location">Location</label>
                    <input
                      defaultValue={selectedGallery.location}
                      id="edit-gallery-location"
                      maxLength={120}
                      name="location"
                    />
                  </div>
                  <div className="studio-field is-full">
                    <label htmlFor="edit-gallery-description">Description</label>
                    <textarea
                      defaultValue={selectedGallery.description}
                      id="edit-gallery-description"
                      maxLength={1000}
                      name="description"
                      rows={4}
                    />
                  </div>
                  <div className="studio-field is-full">
                    <button className="studio-btn studio-btn-primary" disabled={isBusy || isUploading} type="submit">
                      {isBusy ? "Saving…" : "Save details"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="studio-drawer-section">
                <h3>Presentation &amp; homepage</h3>
                <div className="studio-form-grid">
                  <div className="studio-field is-full">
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
                  <label className="studio-toggle is-full">
                    <input
                      checked={selectedGallery.featured}
                      disabled={isBusy || isUploading}
                      onChange={(event) =>
                        void patchGallery(
                          selectedGallery,
                          { featured: event.target.checked },
                          event.target.checked
                            ? "Story featured on the homepage."
                            : "Story removed from selected work.",
                        )
                      }
                      type="checkbox"
                    />
                    <span>Feature this story on the homepage</span>
                  </label>
                  {selectedGallery.featured ? (
                    <div className="studio-field is-full">
                      <label htmlFor="featured-position">Homepage sequence</label>
                      <input
                        defaultValue={selectedGallery.featured_position + 1}
                        disabled={isBusy || isUploading}
                        id="featured-position"
                        key={`${selectedGallery.id}-${selectedGallery.featured_position}`}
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
                </div>
              </section>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Plate Inspector Drawer */}
      {inspectedImage && selectedGallery ? (
        <div
          className="studio-drawer-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setInspectingImageId(null);
          }}
        >
          <aside aria-labelledby="plate-drawer-title" aria-modal="true" className="studio-drawer" role="dialog">
            {(() => {
              const crop = cropForImage(inspectedImage);
              const metadata = metadataDrafts[inspectedImage.id] ?? {
                altText: inspectedImage.alt_text,
                caption: inspectedImage.caption ?? "",
              };
              const isCover = selectedGallery.cover_image === inspectedImage.public_path;

              return (
                <>
                  <header className="studio-drawer-header">
                    <div>
                      <p className="eyebrow">Plate inspector</p>
                      <h2 id="plate-drawer-title">Edit &amp; frame photograph</h2>
                    </div>
                    <button
                      aria-label="Close plate inspector"
                      className="studio-icon-btn"
                      onClick={() => setInspectingImageId(null)}
                      type="button"
                    >
                      <X aria-hidden="true" size={18} />
                    </button>
                  </header>

                  <div className="studio-drawer-body">
                    <div className="studio-inspector-preview">
                      {inspectedImage.admin_image_error ? (
                        <span className="studio-plate-error">Preview unavailable</span>
                      ) : (
                        <Image
                          alt={metadata.altText}
                          className="studio-inspector-img"
                          height={420}
                          src={inspectedImage.admin_image_url ?? inspectedImage.image_url}
                          style={{ objectPosition: cropPositionStyle(crop) }}
                          width={560}
                        />
                      )}
                    </div>

                    <section className="studio-drawer-section">
                      <h3>Crop framing</h3>
                      <div className="studio-range-field">
                        <label>
                          <span>Horizontal focus</span>
                          <output>{crop.x}%</output>
                        </label>
                        <input
                          aria-label={`Horizontal crop for ${inspectedImage.alt_text}`}
                          max={100}
                          min={0}
                          onChange={(event) =>
                            setCropDrafts((current) => ({
                              ...current,
                              [inspectedImage.id]: {
                                ...(current[inspectedImage.id] ?? crop),
                                x: Number(event.target.value),
                              },
                            }))
                          }
                          type="range"
                          value={crop.x}
                        />
                      </div>
                      <div className="studio-range-field">
                        <label>
                          <span>Vertical focus</span>
                          <output>{crop.y}%</output>
                        </label>
                        <input
                          aria-label={`Vertical crop for ${inspectedImage.alt_text}`}
                          max={100}
                          min={0}
                          onChange={(event) =>
                            setCropDrafts((current) => ({
                              ...current,
                              [inspectedImage.id]: {
                                ...(current[inspectedImage.id] ?? crop),
                                y: Number(event.target.value),
                              },
                            }))
                          }
                          type="range"
                          value={crop.y}
                        />
                      </div>
                      <div className="studio-inline-actions">
                        <button
                          className="studio-btn studio-btn-ghost studio-btn-sm"
                          disabled={isBusy || isUploading || cropSavingId !== null || (crop.x === 50 && crop.y === 50)}
                          onClick={() =>
                            setCropDrafts((current) => ({
                              ...current,
                              [inspectedImage.id]: { x: 50, y: 50 },
                            }))
                          }
                          type="button"
                        >
                          Center
                        </button>
                        <button
                          className="studio-btn studio-btn-secondary studio-btn-sm"
                          disabled={
                            isBusy ||
                            isUploading ||
                            cropSavingId !== null ||
                            (crop.x === inspectedImage.crop_x && crop.y === inspectedImage.crop_y)
                          }
                          onClick={() => void saveImageCrop(selectedGallery, inspectedImage)}
                          type="button"
                        >
                          {cropSavingId === inspectedImage.id ? "Saving…" : "Save framing"}
                        </button>
                      </div>
                    </section>

                    <section className="studio-drawer-section">
                      <h3>Details</h3>
                      <div className="studio-form-grid">
                        <div className="studio-field is-full">
                          <label htmlFor="plate-alt-input">Alt text</label>
                          <input
                            id="plate-alt-input"
                            maxLength={300}
                            onChange={(event) =>
                              setMetadataDrafts((current) => ({
                                ...current,
                                [inspectedImage.id]: { ...metadata, altText: event.target.value },
                              }))
                            }
                            value={metadata.altText}
                          />
                        </div>
                        <div className="studio-field is-full">
                          <label htmlFor="plate-caption-input">Caption</label>
                          <input
                            id="plate-caption-input"
                            maxLength={300}
                            onChange={(event) =>
                              setMetadataDrafts((current) => ({
                                ...current,
                                [inspectedImage.id]: { ...metadata, caption: event.target.value },
                              }))
                            }
                            value={metadata.caption}
                          />
                        </div>
                        <div className="studio-field is-full">
                          <button
                            className="studio-btn studio-btn-primary studio-btn-sm"
                            disabled={metadataSavingId === inspectedImage.id}
                            onClick={() => void saveImageMetadata(selectedGallery, inspectedImage)}
                            type="button"
                          >
                            {metadataSavingId === inspectedImage.id ? "Saving…" : "Save details"}
                          </button>
                        </div>
                      </div>
                    </section>

                    <section className="studio-drawer-section">
                      <h3>File &amp; cover</h3>
                      <div className="studio-inline-actions">
                        <button
                          className="studio-btn studio-btn-secondary studio-btn-sm"
                          disabled={isBusy || isCover}
                          onClick={() =>
                            void patchGallery(
                              selectedGallery,
                              { coverImageId: inspectedImage.id },
                              "Gallery cover updated.",
                            )
                          }
                          type="button"
                        >
                          {isCover ? "Current cover" : "Set as cover"}
                        </button>
                        <label className="studio-btn studio-btn-secondary studio-btn-sm studio-file-btn">
                          {replacingImageId === inspectedImage.id
                            ? `Replacing ${replacementProgress}%…`
                            : "Replace file"}
                          <input
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            disabled={replacingImageId !== null}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void replaceImage(selectedGallery, inspectedImage, file);
                              event.currentTarget.value = "";
                            }}
                            type="file"
                          />
                        </label>
                        <button
                          className="studio-btn studio-btn-ghost studio-btn-sm is-danger"
                          disabled={isBusy}
                          onClick={() => void deleteImage(selectedGallery, inspectedImage)}
                          type="button"
                        >
                          <Trash2 aria-hidden="true" size={14} />
                          Delete
                        </button>
                      </div>
                    </section>
                  </div>
                </>
              );
            })()}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
