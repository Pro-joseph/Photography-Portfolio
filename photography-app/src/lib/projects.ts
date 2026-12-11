import {
  createClient as createPublicClient,
  isSupabaseConfigured,
} from "@/lib/supabase/public";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { sampleProjects, type PortfolioProject } from "@/lib/site";

type GalleryRecord = {
  id: string;
  slug: string;
  title: string;
  category: PortfolioProject["category"];
  location: string;
  shot_at: string | null;
  description: string;
  cover_image: string | null;
  gallery_images: {
    image_url: string;
    alt_text: string;
    caption: string | null;
  }[];
};

function mapGallery(gallery: GalleryRecord): PortfolioProject {
  const images = gallery.gallery_images.map((image) => ({
    src: image.image_url,
    alt: image.alt_text,
    caption: image.caption ?? undefined,
  }));
  return {
    id: gallery.id,
    slug: gallery.slug,
    title: gallery.title,
    category: gallery.category,
    location: gallery.location,
    date: gallery.shot_at ?? "",
    description: gallery.description,
    coverImage: gallery.cover_image ?? images[0]?.src ?? "",
    images,
  };
}

export async function getPortfolioProjects(): Promise<PortfolioProject[]> {
  if (!isSupabaseConfigured()) return sampleProjects;
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("galleries")
    .select(
      "id, slug, title, category, location, shot_at, description, cover_image, gallery_images(image_url, alt_text, caption)",
    )
    .eq("published", true)
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "gallery_images", ascending: true });

  if (error) {
    console.error("Could not load published galleries.", error);
    throw new Error("Published galleries are temporarily unavailable.");
  }
  return (data as GalleryRecord[]).map(mapGallery);
}

export async function getAdminGalleries() {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("galleries")
    .select(
      "id, slug, title, category, location, description, published, created_at, cover_image, gallery_images(id, image_url, alt_text, caption, position)",
    )
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "gallery_images", ascending: true });
  if (error) {
    console.error("Could not load admin galleries.", error);
    throw new Error("Gallery management is temporarily unavailable.");
  }
  return data;
}

export async function getProjectBySlug(slug: string) {
  const projects = await getPortfolioProjects();
  return projects.find((project) => project.slug === slug);
}

export async function getHomepageProjects() {
  const projects = await getPortfolioProjects();
  return projects.slice(0, 3);
}
