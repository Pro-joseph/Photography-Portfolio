import { NextResponse } from "next/server";
import { z } from "zod";
import {
  galleryImagePaths,
  resumableUploadEndpoint,
} from "@/lib/gallery-image-storage";
import {
  MAX_OPTIMIZED_BYTES,
  MAX_ORIGINAL_BYTES,
} from "@/lib/image-optimization-options";
import { getAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/public";

export const runtime = "nodejs";

const idSchema = z.string().uuid();
const uploadSchema = z.object({
  uploadRequestId: z.string().uuid(),
  originalName: z.string().trim().min(1).max(255),
  originalContentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif"]),
  originalSize: z.number().int().positive().max(MAX_ORIGINAL_BYTES),
  optimizedSize: z.number().int().positive().max(MAX_OPTIMIZED_BYTES),
  imageId: z.string().uuid().optional(),
}).strict();

type RouteContext = { params: Promise<{ id: string }> };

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

  const input = uploadSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json(
      { error: "Choose a valid photograph and upload request." },
      { status: 400 },
    );
  }

  const { data: gallery, error: galleryError } = await supabase
    .from("galleries")
    .select("id")
    .eq("id", galleryId)
    .maybeSingle();
  if (galleryError) {
    console.error("Could not verify the upload gallery.", galleryError);
    return NextResponse.json({ error: "Could not verify the selected gallery." }, { status: 500 });
  }
  if (!gallery) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });

  if (input.data.imageId) {
    const { data: image, error: imageError } = await supabase
      .from("gallery_images")
      .select("id")
      .eq("gallery_id", galleryId)
      .eq("id", input.data.imageId)
      .maybeSingle();
    if (imageError) {
      console.error("Could not verify the photograph to replace.", imageError);
      return NextResponse.json({ error: "Could not verify the selected photograph." }, { status: 500 });
    }
    if (!image) return NextResponse.json({ error: "Photograph not found." }, { status: 404 });
  }

  const paths = galleryImagePaths(
    galleryId,
    input.data.uploadRequestId,
    input.data.originalContentType,
    input.data.imageId,
  );
  const [originalUpload, optimizedUpload] = await Promise.all([
    supabase.storage
      .from("portfolio-originals")
      .createSignedUploadUrl(paths.originalPath, { upsert: true }),
    supabase.storage
      .from("portfolio-public")
      .createSignedUploadUrl(paths.publicPath, { upsert: true }),
  ]);
  if (originalUpload.error || optimizedUpload.error) {
    console.error(
      "Could not create signed gallery upload URLs.",
      originalUpload.error ?? optimizedUpload.error,
    );
    return NextResponse.json(
      { error: "Could not prepare secure upload access. Check the Supabase storage policies." },
      { status: 500 },
    );
  }

  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!projectUrl) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }

  return NextResponse.json({
    endpoint: resumableUploadEndpoint(projectUrl),
    original: {
      bucket: "portfolio-originals",
      path: paths.originalPath,
      token: originalUpload.data.token,
      contentType: input.data.originalContentType,
    },
    optimized: {
      bucket: "portfolio-public",
      path: paths.publicPath,
      token: optimizedUpload.data.token,
      contentType: "image/webp",
    },
  });
}
