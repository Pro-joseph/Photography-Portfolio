import {
  createClient as createPublicClient,
  isSupabaseConfigured,
} from "@/lib/supabase/public";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/supabase/admin";
import { sampleProjects, type GalleryLayout, type PortfolioProject } from "@/lib/site";
import { createPortfolioImageUrlMap } from "@/lib/portfolio-image-urls";
import type { SupabaseClient } from "@supabase/supabase-js";

type GalleryRecord = {
  id: string;
  slug: string;
  title: string;
  category: PortfolioProject["category"];
  layout_variant: GalleryLayout;
  featured: boolean;
  featured_position: number;
  location: string;
  shot_at: string | null;
  description: string;
  cover_image: string | null;
  gallery_images: {
    image_url: string;
    public_path: string;
    signed_url?: string;
    alt_text: string;
    caption: string | null;
  }[];
};

type AdminGalleryRecord = {
  published: boolean;
  gallery_images: {
    image_url: string;
    public_path: string;
    alt_text: string;
    caption: string | null;
    [key: string]: unknown;
  }[];
};

type GalleryWithAdminUrls<T extends AdminGalleryRecord> = Omit<T, "gallery_images"> & {
  gallery_images: (
    T["gallery_images"][number] & {
      admin_image_url?: string;
      admin_image_error?: string;
    }
  )[];
};

export async function attachAdminGalleryImageUrls<T extends AdminGalleryRecord>(
  supabase: SupabaseClient,
  galleries: T[],
): Promise<GalleryWithAdminUrls<T>[]> {
  const paths = galleries.flatMap((gallery) =>
    gallery.gallery_images.map((image) => image.public_path),
  );
  if (!paths.length) return galleries;

  let signedByPath: Map<string, string>;
  try {
    signedByPath = await createPortfolioImageUrlMap(supabase, paths, 600);
  } catch (error) {
    console.error("Could not create secure admin image previews.", error);
    return galleries.map((gallery) => ({
      ...gallery,
      gallery_images: gallery.gallery_images.map((image) =>
        ({ ...image, admin_image_error: "Secure image preview is unavailable." }),
      ),
    })) as GalleryWithAdminUrls<T>[];
  }
  return galleries.map((gallery) => ({
    ...gallery,
    gallery_images: gallery.gallery_images.map((image) => {
      const signedUrl = signedByPath.get(image.public_path);
      if (!signedUrl) {
        return { ...image, admin_image_error: "Secure image preview is unavailable." };
      }
      return { ...image, admin_image_url: signedUrl };
    }),
  })) as GalleryWithAdminUrls<T>[];
}

function mapGallery(gallery: GalleryRecord): PortfolioProject {
  const images = gallery.gallery_images.map((image) => ({
    src: image.signed_url ?? image.image_url,
    alt: image.alt_text,
    caption: image.caption ?? undefined,
  }));
  const cover = gallery.gallery_images.find(
    (image) => image.public_path === gallery.cover_image || image.image_url === gallery.cover_image,
  );
  return {
    id: gallery.id,
    slug: gallery.slug,
    title: gallery.title,
    category: gallery.category,
    layoutVariant: gallery.layout_variant,
    featured: gallery.featured,
    featuredPosition: gallery.featured_position,
    location: gallery.location,
    date: gallery.shot_at ?? "",
    description: gallery.description,
    coverImage: cover?.signed_url ?? images[0]?.src ?? "",
    images,
  };
}

export async function getPortfolioProjects(): Promise<PortfolioProject[]> {
  if (!isSupabaseConfigured()) return sampleProjects;
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("galleries")
    .select(
      "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, cover_image, gallery_images(image_url, public_path, alt_text, caption)",
    )
    .eq("published", true)
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "gallery_images", ascending: true });

  if (error) {
    console.error("Could not load published galleries.", error);
    throw new Error("Published galleries are temporarily unavailable.");
  }
  const galleries = data as GalleryRecord[];
  let signedByPath: Map<string, string>;
  try {
    signedByPath = await createPortfolioImageUrlMap(
      supabase,
      galleries.flatMap((gallery) => gallery.gallery_images.map((image) => image.public_path)),
    );
  } catch (error) {
    console.error("Could not create public gallery image URLs.", error);
    throw new Error("Published gallery photographs are temporarily unavailable.");
  }
  return galleries.map((gallery) =>
    mapGallery({
      ...gallery,
      gallery_images: gallery.gallery_images.map((image) => ({
        ...image,
        signed_url: signedByPath.get(image.public_path),
      })),
    }),
  );
}

export async function getAdminGalleries() {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("galleries")
    .select(
      "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, published, created_at, cover_image, gallery_images(id, image_url, public_path, alt_text, caption, position)",
    )
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "gallery_images", ascending: true });
  if (error) {
    console.error("Could not load admin galleries.", error);
    throw new Error("Gallery management is temporarily unavailable.");
  }
  return attachAdminGalleryImageUrls(supabase, data);
}

export async function getProjectBySlug(slug: string, options: { preview?: boolean } = {}) {
  if (options.preview) {
    const { supabase, user } = await getAdminSession();
    if (!user) return undefined;
    const { data, error } = await supabase
      .from("galleries")
      .select(
        "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, cover_image, published, gallery_images(image_url, public_path, alt_text, caption)",
      )
      .eq("slug", slug)
      .maybeSingle();
    if (error) {
      console.error("Could not load gallery preview.", error);
      throw new Error("Gallery preview is temporarily unavailable.");
    }
    if (!data) return undefined;
    const [previewGallery] = await attachAdminGalleryImageUrls(supabase, [data]);
    if (!previewGallery) return undefined;
    const projectRecord: GalleryRecord = {
      id: previewGallery.id,
      slug: previewGallery.slug,
      title: previewGallery.title,
      category: previewGallery.category,
      layout_variant: previewGallery.layout_variant,
      featured: previewGallery.featured,
      featured_position: previewGallery.featured_position,
      location: previewGallery.location,
      shot_at: previewGallery.shot_at,
      description: previewGallery.description,
      cover_image: previewGallery.cover_image,
      gallery_images: previewGallery.gallery_images.map((image) => {
        if (!image.admin_image_url) {
          throw new Error("A secure preview URL could not be created for this draft image.");
        }
        return {
          image_url: image.image_url,
          public_path: image.public_path,
          signed_url: image.admin_image_url,
          alt_text: image.alt_text,
          caption: image.caption,
        };
      }),
    };
    return mapGallery(projectRecord);
  }
  const projects = await getPortfolioProjects();
  return projects.find((project) => project.slug === slug);
}

export async function getHomepageProjects() {
  const projects = await getPortfolioProjects();
  const featured = projects
    .filter((project) => project.featured)
    .sort((left, right) => left.featuredPosition - right.featuredPosition);
  return (featured.length ? featured : projects).slice(0, featured.length ? 4 : 3);
}
