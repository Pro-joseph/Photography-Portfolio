import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  siteAppearanceImageSlots,
  type SiteAppearanceImageColumn,
  type SiteAppearanceImageId,
} from "@/lib/site-appearance-config";
import {
  MAX_IMAGE_DIMENSION,
  MAX_OPTIMIZED_BYTES,
  MAX_SITE_UPLOAD_BYTES,
  WEBP_QUALITY,
} from "@/lib/image-optimization-options";
import { scheduleStorageCleanup } from "@/lib/storage-cleanup";
import { SIGNED_IMAGE_URL_TTL_SECONDS } from "@/lib/portfolio-image-urls";
import { getAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/public";

export const runtime = "nodejs";
export const maxDuration = 60;

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
function isImageId(value: unknown): value is SiteAppearanceImageId {
  return siteAppearanceImageSlots.some((slot) => slot.id === value);
}

const colorsSchema = z.object({
  page: z.string().regex(/^#[0-9a-f]{6}$/i),
  surface: z.string().regex(/^#[0-9a-f]{6}$/i),
  text: z.string().regex(/^#[0-9a-f]{6}$/i),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
}).strict();
const appearanceUpdateSchema = z.object({
  colors: colorsSchema.optional(),
  siteName: z.string().trim().min(2).max(80).optional(),
  imageCrop: z.object({
    imageId: z.string().refine(isImageId),
    x: z.number().int().min(0).max(100),
    y: z.number().int().min(0).max(100),
  }).strict().optional(),
}).strict().refine(
  (value) =>
    value.imageCrop !== undefined
      ? value.colors === undefined && value.siteName === undefined
      : value.colors !== undefined || value.siteName !== undefined,
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isFile(entry: FormDataEntryValue | null): entry is File {
  return entry instanceof File;
}

function cleanupWarning(result: { pending: number; error?: string }) {
  if (result.pending > 0) {
    return `${result.pending} old site image(s) still need storage cleanup. Retry from the studio dashboard.`;
  }
  return result.error;
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const input = appearanceUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json(
      { error: "Choose a valid site name or six-digit color palette." },
      { status: 400 },
    );
  }

  const updates: {
    site_name?: string;
    page_color?: string;
    surface_color?: string;
    text_color?: string;
    accent_color?: string;
    updated_at: string;
  } = { updated_at: new Date().toISOString() };
  if (input.data.siteName !== undefined) updates.site_name = input.data.siteName;
  if (input.data.colors) {
    updates.page_color = input.data.colors.page;
    updates.surface_color = input.data.colors.surface;
    updates.text_color = input.data.colors.text;
    updates.accent_color = input.data.colors.accent;
  }
  if (input.data.imageCrop && !input.data.colors && input.data.siteName === undefined) {
    const { data: crop, error: cropError } = await supabase.rpc("set_site_image_crop", {
      p_image_id: input.data.imageCrop.imageId,
      p_x: input.data.imageCrop.x,
      p_y: input.data.imageCrop.y,
    });
    if (cropError) {
      if (cropError.code === "42883" || cropError.code === "PGRST202") {
        return NextResponse.json(
          { error: "Apply supabase/migrations/008_image_crop_positions.sql before saving image framing." },
          { status: 503 },
        );
      }
      if (cropError.code === "42501") {
        return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
      }
      if (cropError.code === "22023") {
        return NextResponse.json({ error: "Choose a valid image and crop position." }, { status: 400 });
      }
      console.error("Could not save site image framing.", cropError);
      return NextResponse.json({ error: "Could not save site image framing." }, { status: 500 });
    }
    if (!isRecord(crop) || typeof crop.x !== "number" || typeof crop.y !== "number") {
      console.error("The site image crop update returned an invalid result.");
      return NextResponse.json({ error: "Could not confirm saved image framing." }, { status: 500 });
    }
    return NextResponse.json({
      saved: true,
      imageCrop: { imageId: input.data.imageCrop.imageId, x: crop.x, y: crop.y },
    });
  }

  const { data, error } = await supabase
    .from("site_appearance")
    .update(updates)
    .eq("id", true)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "42501") {
      return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
    }
    if (input.data.siteName !== undefined && (error.code === "PGRST204" || error.code === "42703")) {
      return NextResponse.json(
        { error: "Apply supabase/migrations/005_site_name.sql before saving the site name." },
        { status: 503 },
      );
    }
    console.error("Could not save site appearance settings.", error);
    return NextResponse.json({ error: "Could not save site appearance settings." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Site appearance settings are not initialized." }, { status: 500 });
  }
  return NextResponse.json({ saved: true, siteName: input.data.siteName });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Could not read the site image upload." }, { status: 400 });
  }
  const imageId = formData.get("imageId");
  const file = formData.get("file");
  if (!isImageId(imageId) || !isFile(file)) {
    return NextResponse.json({ error: "Choose a valid site image and photograph." }, { status: 400 });
  }
  if (!imageTypes.has(file.type) || file.size === 0 || file.size > MAX_SITE_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "Choose a JPEG, PNG, WebP or AVIF image no larger than 4 MB after optimization." },
      { status: 400 },
    );
  }

  let optimized: Buffer;
  try {
    const source = Buffer.from(await file.arrayBuffer());
    const metadata = await sharp(source, { limitInputPixels: 80_000_000 }).metadata();
    if (!metadata.width || !metadata.height || !["jpeg", "png", "webp", "avif"].includes(metadata.format ?? "")) {
      return NextResponse.json({ error: "This file is not a supported photograph." }, { status: 400 });
    }
    optimized = await sharp(source, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: Math.round(WEBP_QUALITY * 100), effort: 5 })
      .toBuffer();
  } catch (error) {
    console.warn("A site appearance image could not be processed.", error);
    return NextResponse.json({ error: "This photograph could not be read or optimized." }, { status: 400 });
  }
  if (optimized.length > MAX_OPTIMIZED_BYTES) {
    return NextResponse.json({ error: "The optimized photograph is too large to store." }, { status: 400 });
  }

  const slot = siteAppearanceImageSlots.find((entry) => entry.id === imageId);
  if (!slot) {
    return NextResponse.json({ error: "Choose a valid site image." }, { status: 400 });
  }

  const { data: current, error: currentError } = await supabase
    .from("site_appearance")
    .select(slot.column)
    .eq("id", true)
    .maybeSingle();
  if (currentError) {
    console.error("Could not load the current site image.", currentError);
    return NextResponse.json({ error: "Could not verify the current site image." }, { status: 500 });
  }
  if (!current) {
    return NextResponse.json({ error: "Site appearance settings are not initialized." }, { status: 500 });
  }

  const previousPath = (current as Partial<Record<SiteAppearanceImageColumn, string | null>>)[slot.column];
  const path = `site-assets/${imageId}/${randomUUID()}.webp`;
  const { error: uploadError } = await supabase.storage
    .from("portfolio-public")
    .upload(path, optimized, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });
  if (uploadError) {
    console.error("Could not store the site appearance image.", uploadError);
    return NextResponse.json({ error: "Could not store the optimized site image." }, { status: 500 });
  }

  const { data: signedImage, error: signedUrlError } = await supabase.storage
    .from("portfolio-public")
    .createSignedUrl(path, SIGNED_IMAGE_URL_TTL_SECONDS);
  if (signedUrlError || !signedImage?.signedUrl) {
    console.error("Could not create a secure URL for the site appearance image.", signedUrlError);
    const cleanup = await scheduleStorageCleanup(supabase, [{ bucketId: "portfolio-public", path }]);
    return NextResponse.json(
      {
        error: cleanup.pending > 0
          ? "Could not prepare the site image; storage cleanup is still pending."
          : "Could not create a secure URL for the site image.",
      },
      { status: 500 },
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from("site_appearance")
    .update({ [slot.column]: path, updated_at: new Date().toISOString() })
    .eq("id", true)
    .select("id")
    .maybeSingle();
  if (updateError || !updated) {
    const cleanup = await scheduleStorageCleanup(supabase, [{ bucketId: "portfolio-public", path }]);
    if (updateError?.code === "42501") {
      return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
    }
    if (updateError) {
      console.error("Could not save the site image path.", updateError);
    }
    return NextResponse.json(
      {
        error: cleanup.pending
          ? "Could not save the site image; its uploaded file is queued for cleanup."
          : "Could not save the site image.",
      },
      { status: 500 },
    );
  }

  const cleanup = previousPath && previousPath.startsWith("site-assets/")
    ? await scheduleStorageCleanup(supabase, [{ bucketId: "portfolio-public", path: previousPath }])
    : { pending: 0 };
  return NextResponse.json({ url: signedImage.signedUrl, warning: cleanupWarning(cleanup) });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const input = z.object({ imageId: z.string() }).strict().safeParse(
    await request.json().catch(() => null),
  );
  if (!input.success || !isImageId(input.data.imageId)) {
    return NextResponse.json({ error: "Choose a valid site image to restore." }, { status: 400 });
  }
  const slot = siteAppearanceImageSlots.find((entry) => entry.id === input.data.imageId);
  if (!slot) {
    return NextResponse.json({ error: "Choose a valid site image to restore." }, { status: 400 });
  }

  const { data: current, error: currentError } = await supabase
    .from("site_appearance")
    .select(slot.column)
    .eq("id", true)
    .maybeSingle();
  if (currentError) {
    console.error("Could not load the current site image.", currentError);
    return NextResponse.json({ error: "Could not verify the current site image." }, { status: 500 });
  }
  if (!current) {
    return NextResponse.json({ error: "Site appearance settings are not initialized." }, { status: 500 });
  }
  const previousPath = (current as Partial<Record<SiteAppearanceImageColumn, string | null>>)[slot.column];

  const { data: updated, error: updateError } = await supabase
    .from("site_appearance")
    .update({ [slot.column]: null, updated_at: new Date().toISOString() })
    .eq("id", true)
    .select("id")
    .maybeSingle();
  if (updateError) {
    if (updateError.code === "42501") {
      return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
    }
    console.error("Could not restore the default site image.", updateError);
    return NextResponse.json({ error: "Could not restore the default site image." }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ error: "Site appearance settings are not initialized." }, { status: 500 });
  }

  const cleanup = previousPath && previousPath.startsWith("site-assets/")
    ? await scheduleStorageCleanup(supabase, [{ bucketId: "portfolio-public", path: previousPath }])
    : { pending: 0 };
  return NextResponse.json({ restored: true, warning: cleanupWarning(cleanup) });
}
