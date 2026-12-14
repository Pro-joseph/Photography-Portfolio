import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextResponse } from "next/server";
import {
  MAX_IMAGE_DIMENSION,
  MAX_SITE_IMAGE_BYTES,
  MAX_SITE_UPLOAD_BYTES,
  WEBP_QUALITY,
} from "@/lib/image-optimization-options";
import { SIGNED_IMAGE_URL_TTL_SECONDS } from "@/lib/portfolio-image-urls";
import { scheduleStorageCleanup } from "@/lib/storage-cleanup";
import { getAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/public";

export const runtime = "nodejs";
export const maxDuration = 60;

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

function isFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File;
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
    return NextResponse.json({ error: "Could not read the journal image upload." }, { status: 400 });
  }
  const file = formData.get("file");
  const purpose = formData.get("purpose");
  if (purpose !== "stories" && purpose !== "principles") {
    return NextResponse.json({ error: "Choose whether this image is for a story or principle." }, { status: 400 });
  }
  if (!isFile(file) || !imageTypes.has(file.type) || file.size === 0 || file.size > MAX_SITE_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Choose a JPEG, PNG, WebP or AVIF image no larger than 100 MB." },
      { status: 400 },
    );
  }

  let optimized: Buffer;
  try {
    const source = Buffer.from(await file.arrayBuffer());
    const metadata = await sharp(source, { limitInputPixels: 80_000_000 }).metadata();
    if (
      !metadata.width
      || !metadata.height
      || !["jpeg", "png", "webp", "avif", "heif"].includes(metadata.format ?? "")
    ) {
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
    console.warn("A journal story photograph could not be processed.", error);
    return NextResponse.json({ error: "This photograph could not be read or optimized." }, { status: 400 });
  }
  if (optimized.length > MAX_SITE_UPLOAD_BYTES) {
    return NextResponse.json({ error: "The optimized photograph is too large to store." }, { status: 400 });
  }

  const path = `site-assets/journal-${purpose}/${randomUUID()}.webp`;
  const { error: uploadError } = await supabase.storage
    .from("portfolio-public")
    .upload(path, optimized, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });
  if (uploadError) {
    console.error("Could not store the journal photograph.", uploadError);
    return NextResponse.json({ error: "Could not store the optimized photograph." }, { status: 500 });
  }

  const { data: signedImage, error: signedUrlError } = await supabase.storage
    .from("portfolio-public")
    .createSignedUrl(path, SIGNED_IMAGE_URL_TTL_SECONDS);
  if (signedUrlError || !signedImage?.signedUrl) {
    console.error("Could not create a secure URL for the journal photograph.", signedUrlError);
    const cleanup = await scheduleStorageCleanup(supabase, [{ bucketId: "portfolio-public", path }]);
    return NextResponse.json(
      {
        error: cleanup.pending > 0
          ? "Could not prepare the photograph; storage cleanup is still pending."
          : "Could not create a secure URL for the photograph.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ path, url: signedImage.signedUrl });
}
