import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";

const idSchema = z.string().uuid();
const updateSchema = z
  .object({
    published: z.boolean().optional(),
    coverImageId: z.string().uuid().optional(),
  })
  .refine((value) => value.published !== undefined || value.coverImageId !== undefined);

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
  const updates: { published?: boolean; cover_image?: string } = {};
  if (input.data.published !== undefined) updates.published = input.data.published;
  if (input.data.coverImageId) {
    const { data: image, error: coverError } = await supabase
      .from("gallery_images")
      .select("image_url")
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
    updates.cover_image = image.image_url;
  }
  const { data, error } = await supabase
    .from("galleries")
    .update(updates)
    .eq("id", id)
    .select("id, published, cover_image")
    .maybeSingle();
  if (error) {
    console.error("Could not update gallery visibility.", error);
    return NextResponse.json({ error: "Could not update this gallery." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });
  return NextResponse.json({ gallery: data });
}
