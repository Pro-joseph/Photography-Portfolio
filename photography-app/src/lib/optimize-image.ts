"use client";

import imageCompression from "browser-image-compression";
import {
  MAX_IMAGE_DIMENSION,
  MAX_OPTIMIZED_BYTES,
  WEBP_QUALITY,
} from "@/lib/image-optimization-options";

export function optimizeImage(
  file: File,
  onProgress: (progress: number) => void,
  quality = WEBP_QUALITY,
  maxSizeBytes = MAX_OPTIMIZED_BYTES,
): Promise<File> {
  return imageCompression(file, {
    fileType: "image/webp",
    initialQuality: quality,
    maxSizeMB: maxSizeBytes / (1024 * 1024),
    maxWidthOrHeight: MAX_IMAGE_DIMENSION,
    onProgress,
    useWebWorker: true,
  });
}

export function createPreviewThumbnail(file: File): Promise<File> {
  return imageCompression(file, {
    fileType: "image/webp",
    initialQuality: 0.72,
    maxSizeMB: 0.25,
    maxWidthOrHeight: 420,
    useWebWorker: true,
  });
}
