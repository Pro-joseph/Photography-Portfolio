import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MAX_IMAGE_DIMENSION,
  MAX_OPTIMIZED_BYTES,
  MAX_ORIGINAL_BYTES,
} from "@/lib/image-optimization-options";
import { scheduleStorageCleanup } from "@/lib/storage-cleanup";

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

export type StoredGalleryImage = {
  originalPath: string;
  publicPath: string;
};

export function galleryImageCleanupItems(paths: StoredGalleryImage) {
  return [
    { bucketId: "portfolio-public" as const, path: paths.publicPath },
    { bucketId: "portfolio-originals" as const, path: paths.originalPath },
  ];
}

export type GalleryImageUploadMetadata = {
  originalContentType: string;
  originalSize: number;
  optimizedSize: number;
};

function extensionForContentType(contentType: string) {
  switch (contentType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    default:
      return null;
  }
}

export function galleryImagePaths(
  galleryId: string,
  uploadRequestId: string,
  originalContentType: string,
  imageId?: string,
): StoredGalleryImage {
  const extension = extensionForContentType(originalContentType);
  if (!extension) {
    throw new ImageUploadError("Choose a supported original photograph.", 400);
  }
  const operationPath = imageId ? `${imageId}/${uploadRequestId}` : uploadRequestId;
  return {
    originalPath: `${galleryId}/${operationPath}.${extension}`,
    publicPath: `${galleryId}/${operationPath}.webp`,
  };
}

export function resumableUploadEndpoint(projectUrl: string) {
  const url = new URL(projectUrl);
  if (url.hostname.endsWith(".supabase.co")) {
    url.hostname = url.hostname.replace(/\.supabase\.co$/, ".storage.supabase.co");
  }
  return `${url.origin}/storage/v1/upload/resumable`;
}

export async function verifyUploadedGalleryImage(
  supabase: SupabaseClient,
  paths: StoredGalleryImage,
  metadata: GalleryImageUploadMetadata,
) {
  if (
    !imageTypes.has(metadata.originalContentType) ||
    metadata.originalSize <= 0 ||
    metadata.originalSize > MAX_ORIGINAL_BYTES ||
    metadata.optimizedSize <= 0 ||
    metadata.optimizedSize > MAX_OPTIMIZED_BYTES
  ) {
    throw new ImageUploadError("The uploaded photograph is outside the allowed size or format limits.", 400);
  }

  const [originalInfo, optimizedInfo] = await Promise.all([
    supabase.storage.from("portfolio-originals").info(paths.originalPath),
    supabase.storage.from("portfolio-public").info(paths.publicPath),
  ]);
  if (originalInfo.error) {
    console.error("Could not verify the uploaded original photograph.", originalInfo.error);
    throw new ImageUploadError("The original photograph has not finished uploading.", 400);
  }
  if (optimizedInfo.error) {
    console.error("Could not verify the optimized photograph.", optimizedInfo.error);
    throw new ImageUploadError("The optimized photograph has not finished uploading.", 400);
  }
  if (
    originalInfo.data.size !== metadata.originalSize ||
    originalInfo.data.contentType !== metadata.originalContentType
  ) {
    throw new ImageUploadError("The uploaded original does not match the selected photograph.", 400);
  }
  if (
    optimizedInfo.data.size !== metadata.optimizedSize ||
    optimizedInfo.data.contentType !== "image/webp"
  ) {
    throw new ImageUploadError("The optimized upload does not match the selected photograph.", 400);
  }

  const { data: optimizedBlob, error: downloadError } = await supabase.storage
    .from("portfolio-public")
    .download(paths.publicPath);
  if (downloadError || !optimizedBlob) {
    console.error("Could not read the uploaded optimized photograph.", downloadError);
    throw new ImageUploadError("Could not verify the optimized photograph.", 500);
  }

  try {
    const optimizedMetadata = await sharp(
      Buffer.from(await optimizedBlob.arrayBuffer()),
      { limitInputPixels: 80_000_000 },
    ).metadata();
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
      throw new ImageUploadError(
        `Optimized photographs must be no larger than ${MAX_IMAGE_DIMENSION} pixels in either dimension.`,
        400,
      );
    }
  } catch (error) {
    if (error instanceof ImageUploadError) throw error;
    console.warn("An uploaded optimized photograph could not be decoded.", error);
    throw new ImageUploadError("The optimized photograph could not be read.", 400);
  }

  return paths;
}

export async function cleanupStoredGalleryImage(
  supabase: SupabaseClient,
  image: StoredGalleryImage,
) {
  return scheduleStorageCleanup(supabase, galleryImageCleanupItems(image));
}
