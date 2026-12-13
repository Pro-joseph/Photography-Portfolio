import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";
import {
  ImageUploadError,
  cleanupStoredGalleryImage,
  prepareGalleryImage,
  storeGalleryImage,
} from "@/lib/gallery-image-storage";

export const runtime = "nodejs";
export const maxDuration = 60;

const idSchema = z.string().uuid();
const reorderSchema = z.object({
  imageIds: z.array(z.string().uuid()).min(1).max(500),
});

type RouteContext = { params: Promise<{ id: string }> };

function isFile(entry: FormDataEntryValue | null): entry is File {
  return entry instanceof File;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { id: galleryId } = await params;
  if (!idSchema.safeParse(galleryId).success) {
    return NextResponse.json({ error: "Invalid gallery." }, { status: 400 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }
  const input = reorderSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "Choose a valid photograph order." }, { status: 400 });
  }
  const { error } = await supabase.rpc("reorder_gallery_images", {
    p_gallery_id: galleryId,
    p_image_ids: input.data.imageIds,
  });
  if (error) {
    if (error.code === "42501") {
      return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
    }
    if (error.code === "22023") {
      return NextResponse.json(
        { error: "The photograph list has changed. Refresh and try again." },
        { status: 409 },
      );
    }
    console.error("Could not reorder gallery images.", error);
    return NextResponse.json({ error: "Could not reorder photographs." }, { status: 500 });
  }
  return NextResponse.json({ reordered: true });
}

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { id: galleryId } = await params;
  if (!idSchema.safeParse(galleryId).success) {
    return NextResponse.json({ error: "Invalid gallery." }, { status: 400 });
  }

  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const { data: gallery, error: galleryError } = await supabase
    .from("galleries")
    .select("id, cover_image")
    .eq("id", galleryId)
    .maybeSingle();
  if (galleryError) {
    console.error("Could not verify the upload gallery.", galleryError);
    return NextResponse.json({ error: "Could not verify the selected gallery." }, { status: 500 });
  }
  if (!gallery) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Could not read the photograph upload." }, { status: 400 });
  }

  const original = formData.get("original");
  const optimizedFile = formData.get("optimized");
  const uploadRequestId = z.string().uuid().safeParse(formData.get("uploadRequestId"));
  const altText = z.string().trim().min(3).max(300).safeParse(formData.get("altText"));
  const caption = z.string().trim().max(300).safeParse(formData.get("caption") ?? "");
  if (!isFile(original) || !isFile(optimizedFile) || !uploadRequestId.success ||
      !altText.success || !caption.success) {
    return NextResponse.json({ error: "Choose a valid photograph and add descriptive alt text." }, { status: 400 });
  }

  const { data: existingImage, error: existingError } = await supabase
    .from("gallery_images")
    .select("id, position, gallery_id")
    .eq("upload_request_id", uploadRequestId.data)
    .maybeSingle();
  if (existingError) {
    console.error("Could not check for a previous upload attempt.", existingError);
    return NextResponse.json({ error: "Could not verify this upload attempt." }, { status: 500 });
  }
  if (existingImage) {
    if (existingImage.gallery_id !== galleryId) {
      return NextResponse.json({ error: "This upload request belongs to a different gallery." }, { status: 409 });
    }
    return NextResponse.json({
      uploaded: {
        id: existingImage.id,
        name: original.name,
        position: existingImage.position,
      },
    });
  }

  let prepared;
  try {
    prepared = await prepareGalleryImage(original, optimizedFile);
  } catch (error) {
    if (error instanceof ImageUploadError) {
      return NextResponse.json(
        { error: error.message, cleanupPending: error.cleanupPending },
        { status: error.status },
      );
    }
    console.error("Could not prepare uploaded photograph.", error);
    return NextResponse.json({ error: "Could not prepare this photograph." }, { status: 500 });
  }

  let stored;
  try {
    stored = await storeGalleryImage(supabase, galleryId, uploadRequestId.data, prepared);
  } catch (error) {
    if (error instanceof ImageUploadError) {
      return NextResponse.json(
        { error: error.message, cleanupPending: error.cleanupPending },
        { status: error.status },
      );
    }
    console.error("Could not store uploaded photograph.", error);
    return NextResponse.json({ error: "Could not store this photograph." }, { status: 500 });
  }

  const { data: lastImage, error: orderError } = await supabase
    .from("gallery_images")
    .select("position")
    .eq("gallery_id", galleryId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (orderError) {
    console.error("Could not determine image ordering.", orderError);
    const cleanup = await cleanupStoredGalleryImage(supabase, stored);
    return NextResponse.json(
      {
        error: cleanup.pending > 0
          ? "Could not prepare the gallery; storage cleanup is still pending."
          : "Could not prepare this gallery for uploads.",
        cleanupPending: cleanup.pending > 0,
      },
      { status: cleanup.pending > 0 ? 207 : 500 },
    );
  }

  const position = (lastImage?.position ?? -1) + 1;
  const { data: image, error: insertError } = await supabase
    .from("gallery_images")
    .insert({
      gallery_id: galleryId,
      image_url: stored.publicPath,
      original_path: stored.originalPath,
      public_path: stored.publicPath,
      alt_text: altText.data,
      caption: caption.data || null,
      position,
      upload_request_id: uploadRequestId.data,
    })
    .select("id, position")
    .maybeSingle();
  if (insertError) {
    if (insertError.code === "23505") {
      const { data: duplicate, error: duplicateError } = await supabase
        .from("gallery_images")
        .select("id, position, gallery_id")
        .eq("upload_request_id", uploadRequestId.data)
        .maybeSingle();
      if (duplicateError) {
        console.error("Could not verify an idempotent upload.", duplicateError);
      }
      if (duplicate?.gallery_id === galleryId) {
        return NextResponse.json({
          uploaded: { id: duplicate.id, name: original.name, position: duplicate.position },
        });
      }
    }
    console.error("Could not save uploaded photograph metadata.", insertError);
    const cleanup = await cleanupStoredGalleryImage(supabase, stored);
    return NextResponse.json(
      {
        error: cleanup.pending > 0
          ? "Could not save this photograph; storage cleanup is still pending."
          : "Could not save this photograph to the gallery.",
        cleanupPending: cleanup.pending > 0,
      },
      { status: cleanup.pending > 0 ? 207 : 500 },
    );
  }

  if (!image) {
    const cleanup = await cleanupStoredGalleryImage(supabase, stored);
    return NextResponse.json(
      {
        error: cleanup.pending > 0
          ? "Could not confirm the saved photograph; cleanup is still pending."
          : "Could not confirm the saved photograph.",
        cleanupPending: cleanup.pending > 0,
      },
      { status: cleanup.pending > 0 ? 207 : 500 },
    );
  }

  if (!gallery.cover_image) {
    const { error } = await supabase
      .from("galleries")
      .update({ cover_image: stored.publicPath })
      .eq("id", galleryId);
    if (error) {
      console.error("Could not set the gallery cover image.", error);
      return NextResponse.json(
        {
          uploaded: { id: image.id, name: original.name, position },
          warning: "Photograph saved, but the gallery cover could not be updated.",
        },
        { status: 207 },
      );
    }
  }

  return NextResponse.json(
    { uploaded: { id: image.id, name: original.name, position } },
  );
}
