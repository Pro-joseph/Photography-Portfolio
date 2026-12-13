import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";
import { attachAdminGalleryImageUrls } from "@/lib/projects";

const gallerySchema = z.object({
  title: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  category: z.enum([
    "Portrait",
    "Fashion",
    "Wedding",
    "Event",
    "Commercial",
    "Product",
    "Lifestyle",
    "Travel & landscape",
  ]),
  layoutVariant: z.enum([
    "editorial-masonry",
    "asymmetric-grid",
    "full-width-feature",
    "two-column",
    "portrait-focused",
  ]).default("editorial-masonry"),
  location: z.string().trim().max(120).default(""),
  shotAt: z.iso.date().optional().or(z.literal("")),
  description: z.string().trim().max(1000).default(""),
});

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }
  const { data, error } = await supabase
    .from("galleries")
    .select(
      "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, published, created_at, cover_image, gallery_images(id, image_url, public_path, alt_text, caption, position)",
    )
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "gallery_images", ascending: true });
  if (error) {
    console.error("Could not retrieve studio galleries.", error);
    return NextResponse.json({ error: "Could not load galleries." }, { status: 500 });
  }
  try {
    const galleries = await attachAdminGalleryImageUrls(supabase, data);
    return NextResponse.json({ galleries });
  } catch (previewError) {
    console.error("Could not secure admin gallery previews.", previewError);
    return NextResponse.json({ error: "Could not load gallery previews." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const input = gallerySchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json(
      { error: input.error.issues[0]?.message ?? "Check the gallery details." },
      { status: 400 },
    );
  }

  const { shotAt, layoutVariant, ...galleryFields } = input.data;
  const { data, error } = await supabase
    .from("galleries")
    .insert({
      ...galleryFields,
      layout_variant: layoutVariant,
      shot_at: shotAt || null,
      published: false,
    })
    .select("id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, published, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "That gallery URL is already in use." }, { status: 409 });
    }
    console.error("Could not create studio gallery.", error);
    return NextResponse.json({ error: "Could not create the gallery." }, { status: 500 });
  }
  return NextResponse.json({ gallery: data }, { status: 201 });
}
