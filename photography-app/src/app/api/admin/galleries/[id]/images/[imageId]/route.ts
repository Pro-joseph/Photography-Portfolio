import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ImageUploadError,
  cleanupStoredGalleryImage,
  prepareGalleryImage,
  storeGalleryImage,
} from "@/lib/gallery-image-storage";
import { retryStorageCleanup } from "@/lib/storage-cleanup";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

const idSchema = z.string().uuid();
const metadataSchema = z.object({
  altText: z.string().trim().min(3).max(300).optional(),
  caption: z.string().trim().max(300).optional().nullable(),
  cropX: z.number().int().min(0).max(100).optional(),
  cropY: z.number().int().min(0).max(100).optional(),
}).strict().refine(
  (value) =>
    (value.altText !== undefined || value.caption !== undefined) ||
    (value.cropX !== undefined && value.cropY !== undefined),
).refine((value) => (value.cropX === undefined) === (value.cropY === undefined));

type RouteContext = { params: Promise<{ id: string; imageId: string }> };

function isFile(entry: FormDataEntryValue | null): entry is File {
  return entry instanceof File;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { id: galleryId, imageId } = await params;
  if (!idSchema.safeParse(galleryId).success || !idSchema.safeParse(imageId).success) {
    return NextResponse.json({ error: "Invalid gallery photograph." }, { status: 400 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }
  const input = metadataSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json(
      { error: "Add valid photograph details or a horizontal and vertical crop position." },
      { status: 400 },
    );
  }

  const updates: {
    alt_text?: string;
    caption?: string | null;
    crop_x?: number;
    crop_y?: number;
  } = {};
  if (input.data.altText !== undefined) updates.alt_text = input.data.altText;
  if (input.data.caption !== undefined) updates.caption = input.data.caption?.trim() || null;
  if (input.data.cropX !== undefined && input.data.cropY !== undefined) {
    updates.crop_x = input.data.cropX;
    updates.crop_y = input.data.cropY;
  }

  const { data, error } = await supabase
    .from("gallery_images")
    .update(updates)
    .eq("gallery_id", galleryId)
    .eq("id", imageId)
    .select(
      input.data.cropX !== undefined
        ? "id, alt_text, caption, crop_x, crop_y"
        : "id, alt_text, caption",
    )
    .maybeSingle();
  if (error) {
    if (
      input.data.cropX !== undefined &&
      (error.code === "42703" || error.code === "PGRST204")
    ) {
      return NextResponse.json(
        { error: "Apply supabase/migrations/008_image_crop_positions.sql before saving image framing." },
        { status: 503 },
      );
    }
    console.error("Could not update photograph details.", error);
    return NextResponse.json({ error: "Could not save photograph details." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Photograph not found." }, { status: 404 });
  return NextResponse.json({ image: data });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { id: galleryId, imageId } = await params;
  if (!idSchema.safeParse(galleryId).success || !idSchema.safeParse(imageId).success) {
    return NextResponse.json({ error: "Invalid gallery photograph." }, { status: 400 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const { data, error } = await supabase.rpc("delete_gallery_image", {
    p_gallery_id: galleryId,
    p_image_id: imageId,
  });
  if (error) {
    if (error.code === "42501") {
      return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
    }
    console.error("Could not delete gallery photograph.", error);
    return NextResponse.json({ error: "Could not delete this photograph." }, { status: 500 });
  }
  if (!data?.length) return NextResponse.json({ error: "Photograph not found." }, { status: 404 });

  const cleanup = await retryStorageCleanup(supabase);
  if (cleanup.error || cleanup.pending > 0) {
    return NextResponse.json(
      {
        deleted: true,
        cleanupPending: true,
        warning: cleanup.error ?? `${cleanup.pending} storage file(s) still need cleanup.`,
      },
      { status: 207 },
    );
  }
  return NextResponse.json({ deleted: true, cleanupPending: false });
}

export async function PUT(request: Request, { params }: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { id: galleryId, imageId } = await params;
  if (!idSchema.safeParse(galleryId).success || !idSchema.safeParse(imageId).success) {
    return NextResponse.json({ error: "Invalid gallery photograph." }, { status: 400 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Could not read the replacement photograph." }, { status: 400 });
  }
  const original = formData.get("original");
  const optimized = formData.get("optimized");
  const uploadRequestId = z.string().uuid().safeParse(formData.get("uploadRequestId"));
  const metadata = metadataSchema.safeParse({
    altText: formData.get("altText"),
    caption: formData.get("caption") ?? "",
  });
  if (!isFile(original) || !isFile(optimized) || !uploadRequestId.success || !metadata.success) {
    return NextResponse.json({ error: "Choose a valid replacement and add descriptive alt text." }, { status: 400 });
  }

  const { data: previousAttempt, error: previousAttemptError } = await supabase
    .from("gallery_images")
    .select("id, gallery_id, image_url")
    .eq("upload_request_id", uploadRequestId.data)
    .maybeSingle();
  if (previousAttemptError) {
    console.error("Could not check for a previous replacement attempt.", previousAttemptError);
    return NextResponse.json({ error: "Could not verify this replacement." }, { status: 500 });
  }
  if (previousAttempt) {
    if (previousAttempt.id !== imageId || previousAttempt.gallery_id !== galleryId) {
      return NextResponse.json({ error: "This replacement request belongs to a different photograph." }, { status: 409 });
    }
    return NextResponse.json({ replaced: true, image: previousAttempt });
  }

  const { data: existingImage, error: existingImageError } = await supabase
    .from("gallery_images")
    .select("id")
    .eq("gallery_id", galleryId)
    .eq("id", imageId)
    .maybeSingle();
  if (existingImageError) {
    console.error("Could not verify the photograph to replace.", existingImageError);
    return NextResponse.json({ error: "Could not verify the selected photograph." }, { status: 500 });
  }
  if (!existingImage) return NextResponse.json({ error: "Photograph not found." }, { status: 404 });

  let prepared;
  try {
    prepared = await prepareGalleryImage(original, optimized);
  } catch (error) {
    if (error instanceof ImageUploadError) {
      return NextResponse.json(
        { error: error.message, cleanupPending: error.cleanupPending },
        { status: error.status },
      );
    }
    console.error("Could not prepare replacement photograph.", error);
    return NextResponse.json({ error: "Could not prepare this photograph." }, { status: 500 });
  }

  let stored;
  try {
    stored = await storeGalleryImage(supabase, galleryId, uploadRequestId.data, prepared, imageId);
  } catch (error) {
    if (error instanceof ImageUploadError) {
      return NextResponse.json(
        { error: error.message, cleanupPending: error.cleanupPending },
        { status: error.status },
      );
    }
    console.error("Could not store replacement photograph.", error);
    return NextResponse.json({ error: "Could not store this replacement." }, { status: 500 });
  }

  const { data: replaced, error: replaceError } = await supabase.rpc("replace_gallery_image", {
    p_gallery_id: galleryId,
    p_image_id: imageId,
    p_image_url: stored.publicPath,
    p_public_path: stored.publicPath,
    p_original_path: stored.originalPath,
    p_alt_text: metadata.data.altText,
    p_caption: metadata.data.caption?.trim() || null,
    p_upload_request_id: uploadRequestId.data,
  });
  if (replaceError) {
    if (replaceError.code === "42501") {
      const cleanup = await cleanupStoredGalleryImage(supabase, stored);
      return NextResponse.json(
        {
          error: cleanup.pending > 0
            ? "Studio admin access is required; replacement-file cleanup is pending."
            : "Studio admin access is required.",
          cleanupPending: cleanup.pending > 0,
        },
        { status: cleanup.pending > 0 ? 207 : 403 },
      );
    }
    if (replaceError.code === "23505") {
      const { data: duplicate, error: duplicateError } = await supabase
        .from("gallery_images")
        .select("id, gallery_id")
        .eq("upload_request_id", uploadRequestId.data)
        .maybeSingle();
      if (duplicateError) {
        console.error("Could not verify an idempotent replacement.", duplicateError);
        return NextResponse.json(
          { error: "Could not verify whether the replacement was saved. Refresh the gallery before retrying." },
          { status: 500 },
        );
      }
      if (duplicate?.id === imageId && duplicate.gallery_id === galleryId) {
        const cleanup = await retryStorageCleanup(supabase);
        return NextResponse.json(
          {
            replaced: true,
            cleanupPending: Boolean(cleanup.error) || cleanup.pending > 0,
            warning: cleanup.error ?? (cleanup.pending > 0
              ? `${cleanup.pending} old storage file(s) still need cleanup.`
              : undefined),
          },
          { status: cleanup.error || cleanup.pending > 0 ? 207 : 200 },
        );
      }
      if (duplicate) {
        const cleanup = await cleanupStoredGalleryImage(supabase, stored);
        return NextResponse.json(
          {
            error: cleanup.pending > 0
              ? "This replacement request belongs to a different photograph; cleanup is still pending."
              : "This replacement request belongs to a different photograph.",
            cleanupPending: cleanup.pending > 0,
          },
          { status: cleanup.pending > 0 ? 207 : 409 },
        );
      }
    }
    console.error("Could not replace the gallery photograph.", replaceError);
    const cleanup = await cleanupStoredGalleryImage(supabase, stored);
    return NextResponse.json(
      {
        error: cleanup.pending > 0
          ? "Could not replace this photograph; replacement-file cleanup is pending."
          : "Could not replace this photograph.",
        cleanupPending: cleanup.pending > 0,
      },
      { status: cleanup.pending > 0 ? 207 : 500 },
    );
  }
  if (!replaced?.length) {
    const cleanup = await cleanupStoredGalleryImage(supabase, stored);
    return NextResponse.json(
      {
        error: cleanup.pending > 0
          ? "Photograph not found; replacement-file cleanup is pending."
          : "Photograph not found.",
        cleanupPending: cleanup.pending > 0,
      },
      { status: cleanup.pending > 0 ? 207 : 404 },
    );
  }

  const cleanup = await retryStorageCleanup(supabase);
  return NextResponse.json(
    {
      replaced: true,
      cleanupPending: Boolean(cleanup.error) || cleanup.pending > 0,
      warning: cleanup.error ?? (cleanup.pending > 0
        ? `${cleanup.pending} old storage file(s) still need cleanup.`
        : undefined),
    },
    { status: cleanup.error || cleanup.pending > 0 ? 207 : 200 },
  );
}
