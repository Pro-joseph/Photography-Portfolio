import { NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

const idSchema = z.string().uuid();
const reorderSchema = z.object({
  imageIds: z.array(z.string().uuid()).min(1).max(500),
});
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const maxFileSize = 12 * 1024 * 1024;
const maxFiles = 12;

type RouteContext = { params: Promise<{ id: string }> };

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

  const formData = await request.formData();
  const files = formData.getAll("images").filter((entry): entry is File => entry instanceof File);
  if (files.length === 0 || files.length > maxFiles) {
    return NextResponse.json(
      { error: `Choose between 1 and ${maxFiles} photographs at a time.` },
      { status: 400 },
    );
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
    return NextResponse.json({ error: "Could not prepare this gallery for uploads." }, { status: 500 });
  }

  let position = (lastImage?.position ?? -1) + 1;
  let firstImageUrl: string | null = null;
  const uploaded: { index: number; name: string; url: string }[] = [];
  const failed: { index: number; name: string; error: string }[] = [];

  for (const [index, file] of files.entries()) {
    if (!imageTypes.has(file.type)) {
      failed.push({ index, name: file.name, error: "Use a JPEG, PNG, WebP or AVIF image." });
      continue;
    }
    if (file.size === 0 || file.size > maxFileSize) {
      failed.push({ index, name: file.name, error: "Each image must be smaller than 12 MB." });
      continue;
    }
    const altText = String(formData.get(`altText_${index}`) ?? "").trim();
    const caption = String(formData.get(`caption_${index}`) ?? "").trim();
    if (altText.length < 3 || altText.length > 300 || caption.length > 300) {
      failed.push({ index, name: file.name, error: "Add descriptive alt text (3–300 characters)." });
      continue;
    }

    const original = Buffer.from(await file.arrayBuffer());
    let optimized: Buffer;
    let originalExtension: string;
    let originalContentType: string;
    try {
      const image = sharp(original, { limitInputPixels: 80_000_000 });
      const metadata = await image.metadata();
      const format = extensionForFormat(metadata.format);
      if (!format || !metadata.width || !metadata.height) {
        failed.push({ index, name: file.name, error: "The image format is not supported." });
        continue;
      }
      optimized = await image
        .rotate()
        .resize({ width: 2600, height: 2600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 84, effort: 5 })
        .toBuffer();
      originalExtension = format.extension;
      originalContentType = format.contentType;
    } catch (error) {
      console.warn("An uploaded file could not be decoded as an image.", error);
      failed.push({ index, name: file.name, error: "This file could not be read as an image." });
      continue;
    }

    const fileId = crypto.randomUUID();
    const originalPath = `${galleryId}/${fileId}.${originalExtension}`;
    const publicPath = `${galleryId}/${fileId}.webp`;
    const originalUpload = await supabase.storage
      .from("portfolio-originals")
      .upload(originalPath, original, {
        contentType: originalContentType,
        upsert: false,
      });
    if (originalUpload.error) {
      console.error("Could not store original photograph.", originalUpload.error);
      failed.push({ index, name: file.name, error: "Could not store the original photograph." });
      continue;
    }

    const publicUpload = await supabase.storage
      .from("portfolio-public")
      .upload(publicPath, optimized, { contentType: "image/webp", upsert: false });
    if (publicUpload.error) {
      console.error("Could not store optimized photograph.", publicUpload.error);
      const cleanup = await supabase.storage.from("portfolio-originals").remove([originalPath]);
      if (cleanup.error) console.error("Could not remove the incomplete original upload.", cleanup.error);
      failed.push({ index, name: file.name, error: "Could not store the optimized photograph." });
      continue;
    }

    const { data: publicUrl } = supabase.storage.from("portfolio-public").getPublicUrl(publicPath);
    const { error: insertError } = await supabase.from("gallery_images").insert({
      gallery_id: galleryId,
      image_url: publicUrl.publicUrl,
      original_path: originalPath,
      public_path: publicPath,
      alt_text: altText,
      caption: caption || null,
      position,
    });
    if (insertError) {
      console.error("Could not save uploaded photograph metadata.", insertError);
      const cleanup = await Promise.all([
        supabase.storage.from("portfolio-originals").remove([originalPath]),
        supabase.storage.from("portfolio-public").remove([publicPath]),
      ]);
      cleanup.forEach((result) => {
        if (result.error) console.error("Could not remove an incomplete photograph upload.", result.error);
      });
      failed.push({ index, name: file.name, error: "Could not save this photograph to the gallery." });
      continue;
    }

    if (!gallery.cover_image && firstImageUrl === null) firstImageUrl = publicUrl.publicUrl;
    uploaded.push({ index, name: file.name, url: publicUrl.publicUrl });
    position += 1;
  }

  if (firstImageUrl) {
    const { error } = await supabase
      .from("galleries")
      .update({ cover_image: firstImageUrl })
      .eq("id", galleryId);
    if (error) {
      console.error("Could not set the gallery cover image.", error);
      return NextResponse.json(
        { uploaded, failed, warning: "Images were saved, but the cover image could not be set." },
        { status: 207 },
      );
    }
  }

  return NextResponse.json(
    { uploaded, failed },
    { status: failed.length > 0 && uploaded.length === 0 ? 400 : 200 },
  );
}
