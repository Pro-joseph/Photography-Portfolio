import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MAX_IMAGE_DIMENSION,
  MAX_OPTIMIZED_BYTES,
  MAX_ORIGINAL_BYTES,
  WEBP_QUALITY,
} from "@/lib/image-optimization-options";
import {
  scheduleStorageCleanup,
  type StorageCleanupResult,
} from "@/lib/storage-cleanup";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export class ImageUploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly cleanupPending = false,
  ) {
    super(message);
    this.name = "ImageUploadError";
  }
}

export type PreparedGalleryImage = {
  original: Buffer;
  optimized: Buffer;
  originalExtension: string;
  originalContentType: string;
};

export type StoredGalleryImage = {
  originalPath: string;
  publicPath: string;
};

function extensionForFormat(format: string | undefined) {
  switch (format) {
    case "jpeg":
      return { extension: "jpg", contentType: "image/jpeg" };
    case "png":
      return { extension: "png", contentType: "image/png" };
    case "webp":
      return { extension: "webp", contentType: "image/webp" };
    case "avif":
      return { extension: "avif", contentType: "image/avif" };
    default:
      return null;
  }
}

export function galleryImageCleanupItems(paths: StoredGalleryImage) {
  return [
    { bucketId: "portfolio-public" as const, path: paths.publicPath },
    { bucketId: "portfolio-originals" as const, path: paths.originalPath },
  ];
}

function uploadFailure(
  message: string,
  status: number,
  cleanup: StorageCleanupResult,
) {
  const detail = cleanup.pending > 0
    ? `${cleanup.pending} file cleanup task${cleanup.pending === 1 ? " is" : "s are"} still pending.`
    : cleanup.error
      ? cleanup.error
      : "";
  return new ImageUploadError(detail ? `${message} ${detail}` : message, status, cleanup.pending > 0);
}

export async function prepareGalleryImage(
  originalFile: File,
  optimizedFile: File,
): Promise<PreparedGalleryImage> {
  if (
    !imageTypes.has(originalFile.type) ||
    originalFile.size === 0 ||
    originalFile.size > MAX_ORIGINAL_BYTES
  ) {
    throw new ImageUploadError("Original photographs must be JPEG, PNG, WebP or AVIF and no larger than 100 MB.", 400);
  }
  if (
    optimizedFile.type !== "image/webp" ||
    optimizedFile.size === 0 ||
    optimizedFile.size > MAX_OPTIMIZED_BYTES
  ) {
    throw new ImageUploadError("Optimized photographs must be valid WebP files no larger than 10 MB.", 400);
  }

  try {
    const original = Buffer.from(await originalFile.arrayBuffer());
    let optimized = Buffer.from(await optimizedFile.arrayBuffer());
    const originalMetadata = await sharp(original, { limitInputPixels: 80_000_000 }).metadata();
    const originalFormat = extensionForFormat(originalMetadata.format);
    if (!originalFormat || !originalMetadata.width || !originalMetadata.height) {
      throw new ImageUploadError("The original photograph could not be decoded.", 400);
    }

    const optimizedMetadata = await sharp(optimized, { limitInputPixels: 80_000_000 }).metadata();
    if (
      optimizedMetadata.format !== "webp" ||
      !optimizedMetadata.width ||
      !optimizedMetadata.height
    ) {
      throw new ImageUploadError("The optimized photograph must be a valid WebP image.", 400);
    }

    if (
      optimizedMetadata.width > MAX_IMAGE_DIMENSION ||
      optimizedMetadata.height > MAX_IMAGE_DIMENSION
    ) {
      optimized = await sharp(optimized, { limitInputPixels: 80_000_000 })
        .resize({
          width: MAX_IMAGE_DIMENSION,
          height: MAX_IMAGE_DIMENSION,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: Math.round(WEBP_QUALITY * 100), effort: 5 })
        .toBuffer();
    }

    return {
      original,
      optimized,
      originalExtension: originalFormat.extension,
      originalContentType: originalFormat.contentType,
    };
  } catch (error) {
    if (error instanceof ImageUploadError) throw error;
    console.warn("An uploaded photograph could not be processed.", error);
    throw new ImageUploadError("This photograph could not be read or optimized.", 400);
  }
}

export async function storeGalleryImage(
  supabase: SupabaseClient,
  galleryId: string,
  uploadRequestId: string,
  prepared: PreparedGalleryImage,
  imageId?: string,
): Promise<StoredGalleryImage> {
  const operationPath = imageId ? `${imageId}/${uploadRequestId}` : uploadRequestId;
  const originalPath = `${galleryId}/${operationPath}.${prepared.originalExtension}`;
  const publicPath = `${galleryId}/${operationPath}.webp`;
  const paths = { originalPath, publicPath, publicUrl: "" };

  const originalUpload = await supabase.storage
    .from("portfolio-originals")
    .upload(originalPath, prepared.original, {
      contentType: prepared.originalContentType,
      upsert: true,
    });
  if (originalUpload.error) {
    console.error("Could not store the private original photograph.", originalUpload.error);
    const cleanup = await scheduleStorageCleanup(supabase, galleryImageCleanupItems(paths));
    throw uploadFailure("Could not store the original photograph.", 500, cleanup);
  }

  const publicUpload = await supabase.storage
    .from("portfolio-public")
    .upload(publicPath, prepared.optimized, {
      contentType: "image/webp",
      upsert: true,
    });
  if (publicUpload.error) {
    console.error("Could not store the optimized photograph.", publicUpload.error);
    const cleanup = await scheduleStorageCleanup(supabase, galleryImageCleanupItems(paths));
    throw uploadFailure("Could not store the optimized photograph.", 500, cleanup);
  }

  return { originalPath, publicPath };
}

export async function cleanupStoredGalleryImage(
  supabase: SupabaseClient,
  image: StoredGalleryImage,
) {
  return scheduleStorageCleanup(supabase, galleryImageCleanupItems(image));
}
