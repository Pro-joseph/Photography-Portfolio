import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";
import { retryStorageCleanup } from "@/lib/storage-cleanup";

const idSchema = z.string().uuid();
const updateSchema = z
  .object({
    title: z.string().trim().min(2).max(100).optional(),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.")
      .optional(),
    category: z.enum([
      "Portrait",
      "Fashion",
      "Wedding",
      "Event",
      "Commercial",
      "Product",
      "Lifestyle",
      "Travel & landscape",
    ]).optional(),
    location: z.string().trim().max(120).optional(),
    shotAt: z.iso.date().optional().or(z.literal("")),
    description: z.string().trim().max(1000).optional(),
    published: z.boolean().optional(),
    coverImageId: z.string().uuid().optional(),
    layoutVariant: z.enum([
      "editorial-masonry",
      "asymmetric-grid",
      "full-width-feature",
      "two-column",
      "portrait-focused",
    ]).optional(),
    featured: z.boolean().optional(),
    featuredPosition: z.number().int().min(0).max(500).optional(),
  })
  .refine((value) =>
    value.title !== undefined ||
    value.slug !== undefined ||
    value.category !== undefined ||
    value.location !== undefined ||
    value.shotAt !== undefined ||
    value.description !== undefined ||
    value.published !== undefined ||
    value.coverImageId !== undefined ||
    value.layoutVariant !== undefined ||
    value.featured !== undefined ||
    value.featuredPosition !== undefined,
  );

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid gallery." }, { status: 400 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }
  const input = updateSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "Choose a valid gallery update." }, { status: 400 });
  }
  if (input.data.published === true) {
    const { count, error: imageError } = await supabase
      .from("gallery_images")
      .select("id", { count: "exact", head: true })
      .eq("gallery_id", id);
    if (imageError) {
      console.error("Could not verify gallery photographs before publishing.", imageError);
      return NextResponse.json({ error: "Could not verify the gallery photographs." }, { status: 500 });
    }
    if (!count) {
      return NextResponse.json(
        { error: "Add at least one photograph before publishing this gallery." },
        { status: 400 },
      );
    }
  }
  const updates: {
    title?: string;
    slug?: string;
    category?: string;
    location?: string;
    shot_at?: string | null;
    description?: string;
    published?: boolean;
    cover_image?: string;
    layout_variant?: string;
    featured?: boolean;
    featured_position?: number;
  } = {};
  if (input.data.title !== undefined) updates.title = input.data.title;
  if (input.data.slug !== undefined) updates.slug = input.data.slug;
  if (input.data.category !== undefined) updates.category = input.data.category;
  if (input.data.location !== undefined) updates.location = input.data.location;
  if (input.data.shotAt !== undefined) updates.shot_at = input.data.shotAt || null;
  if (input.data.description !== undefined) updates.description = input.data.description;
  if (input.data.published !== undefined) updates.published = input.data.published;
  if (input.data.layoutVariant !== undefined) updates.layout_variant = input.data.layoutVariant;
  if (input.data.featured !== undefined) updates.featured = input.data.featured;
  if (input.data.featuredPosition !== undefined) {
    updates.featured_position = input.data.featuredPosition;
  } else if (input.data.featured === true) {
    const { data: featuredGalleries, error: featuredError } = await supabase
      .from("galleries")
      .select("featured_position")
      .eq("featured", true)
      .neq("id", id)
      .order("featured_position", { ascending: false })
      .limit(1);
    if (featuredError) {
      console.error("Could not determine featured gallery order.", featuredError);
      return NextResponse.json({ error: "Could not feature this gallery." }, { status: 500 });
    }
    updates.featured_position = (featuredGalleries?.[0]?.featured_position ?? -1) + 1;
  }
  if (input.data.coverImageId) {
    const { data: image, error: coverError } = await supabase
      .from("gallery_images")
      .select("public_path")
      .eq("gallery_id", id)
      .eq("id", input.data.coverImageId)
      .maybeSingle();
    if (coverError) {
      console.error("Could not verify the selected gallery cover.", coverError);
      return NextResponse.json({ error: "Could not verify the selected cover photograph." }, { status: 500 });
    }
    if (!image) {
      return NextResponse.json(
        { error: "Choose a photograph from this gallery as its cover." },
        { status: 400 },
      );
    }
    updates.cover_image = image.public_path;
  }
  const { data, error } = await supabase
    .from("galleries")
    .update(updates)
    .eq("id", id)
    .select("id, slug, title, category, location, shot_at, description, published, cover_image, layout_variant, featured, featured_position")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "That gallery URL is already in use." }, { status: 409 });
    }
    console.error("Could not update gallery visibility.", error);
    return NextResponse.json({ error: "Could not update this gallery." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });
  return NextResponse.json({ gallery: data });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid gallery." }, { status: 400 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const { data: deleted, error } = await supabase.rpc("delete_gallery", {
    p_gallery_id: id,
  });
  if (error) {
    if (error.code === "42501") {
      return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
    }
    console.error("Could not delete gallery.", error);
    return NextResponse.json({ error: "Could not delete this gallery." }, { status: 500 });
  }
  if (!deleted) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });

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
