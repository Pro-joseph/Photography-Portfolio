import {
  createClient as createPublicClient,
  isSupabaseConfigured,
} from "@/lib/supabase/public";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/supabase/admin";
import { sampleProjects, type GalleryLayout, type PortfolioProject } from "@/lib/site";
import { normalizeCropPosition, type CropPosition } from "@/lib/image-crop";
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
    crop_x?: number;
    crop_y?: number;
    cropPosition?: CropPosition;
  }[];
};

type AdminGalleryRecord = {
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
  published: boolean;
  created_at: string;
  cover_image: string | null;
  gallery_images: {
    id: string;
    image_url: string;
    public_path: string;
    alt_text: string;
    caption: string | null;
    position: number;
    crop_x?: number;
    crop_y?: number;
    [key: string]: unknown;
  }[];
};

type GalleryWithAdminUrls<T extends AdminGalleryRecord> = Omit<T, "gallery_images"> & {
  gallery_images: (
    T["gallery_images"][number] & {
      admin_image_url?: string;
      admin_image_error?: string;
      crop_x: number;
      crop_y: number;
    }
  )[];
};

const adminGallerySelect =
  "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, published, created_at, cover_image, gallery_images(id, image_url, public_path, alt_text, caption, position, crop_x, crop_y)";
const legacyAdminGallerySelect =
  "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, published, created_at, cover_image, gallery_images(id, image_url, public_path, alt_text, caption, position)";

function isMissingCropColumn(error: { code?: string }) {
  return error.code === "42703" || error.code === "PGRST204";
}

async function loadAdminGalleryRecords(supabase: SupabaseClient) {
  const initialQuery = await supabase
    .from("galleries")
    .select(adminGallerySelect)
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "gallery_images", ascending: true });
  let data: AdminGalleryRecord[] | null = initialQuery.data as AdminGalleryRecord[] | null;
  let error = initialQuery.error;
  if (error && isMissingCropColumn(error)) {
    console.warn("Gallery crop settings are unavailable; apply migration 008_image_crop_positions.sql.");
    const fallbackQuery = await supabase
      .from("galleries")
      .select(legacyAdminGallerySelect)
      .order("created_at", { ascending: false })
      .order("position", { referencedTable: "gallery_images", ascending: true });
    data = fallbackQuery.data as AdminGalleryRecord[] | null;
    error = fallbackQuery.error;
  }
  if (error) {
    console.error("Could not load admin galleries.", error);
    throw new Error("Gallery management is temporarily unavailable.");
  }
  return data ?? [];
}

export async function attachAdminGalleryImageUrls(
  supabase: SupabaseClient,
  galleries: AdminGalleryRecord[],
): Promise<GalleryWithAdminUrls<AdminGalleryRecord>[]> {
  const paths = galleries.flatMap((gallery) =>
    gallery.gallery_images.map((image) => image.public_path),
  );
  if (!paths.length) {
    return galleries.map((gallery) => ({
      ...gallery,
      gallery_images: gallery.gallery_images.map((image) => {
        const crop = normalizeCropPosition({ x: image.crop_x, y: image.crop_y });
        return { ...image, crop_x: crop.x, crop_y: crop.y };
      }),
    }));
  }

  let signedByPath: Map<string, string>;
  try {
    signedByPath = await createPortfolioImageUrlMap(supabase, paths, 600);
  } catch (error) {
    console.error("Could not create secure admin image previews.", error);
    return galleries.map((gallery) => ({
      ...gallery,
      gallery_images: gallery.gallery_images.map((image) => {
        const crop = normalizeCropPosition({ x: image.crop_x, y: image.crop_y });
        return {
          ...image,
          crop_x: crop.x,
          crop_y: crop.y,
          admin_image_error: "Secure image preview is unavailable.",
        };
      }),
    }));
  }
  return galleries.map((gallery) => ({
    ...gallery,
    gallery_images: gallery.gallery_images.map((image) => {
      const crop = normalizeCropPosition({ x: image.crop_x, y: image.crop_y });
      const signedUrl = signedByPath.get(image.public_path);
      if (!signedUrl) {
        return {
          ...image,
          crop_x: crop.x,
          crop_y: crop.y,
          admin_image_error: "Secure image preview is unavailable.",
        };
      }
      return { ...image, crop_x: crop.x, crop_y: crop.y, admin_image_url: signedUrl };
    }),
  }));
}

function mapGallery(gallery: GalleryRecord): PortfolioProject {
  const images = gallery.gallery_images.map((image) => ({
    src: image.signed_url ?? image.image_url,
    alt: image.alt_text,
    caption: image.caption ?? undefined,
    cropPosition: image.cropPosition ?? normalizeCropPosition({ x: image.crop_x, y: image.crop_y }),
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
    coverCropPosition: cover?.cropPosition ?? images[0]?.cropPosition,
    images,
  };
}

export async function getPortfolioProjects(): Promise<PortfolioProject[]> {
  if (!isSupabaseConfigured()) return sampleProjects;
  const supabase = createPublicClient();
  const initialQuery = await supabase
    .from("galleries")
    .select(
      "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, cover_image, gallery_images(image_url, public_path, alt_text, caption, crop_x, crop_y)",
    )
    .eq("published", true)
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "gallery_images", ascending: true });

  let data: GalleryRecord[] | null = initialQuery.data as GalleryRecord[] | null;
  let error = initialQuery.error;
  if (error && isMissingCropColumn(error)) {
    console.warn("Gallery crop settings are unavailable; apply migration 008_image_crop_positions.sql.");
    const fallbackQuery = await supabase
      .from("galleries")
      .select(
        "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, cover_image, gallery_images(image_url, public_path, alt_text, caption)",
      )
      .eq("published", true)
      .order("created_at", { ascending: false })
      .order("position", { referencedTable: "gallery_images", ascending: true });
    data = fallbackQuery.data as GalleryRecord[] | null;
    error = fallbackQuery.error;
  }
  if (error) {
    console.error("Could not load published galleries.", error);
    throw new Error("Published galleries are temporarily unavailable.");
  }
  const galleries = (data ?? []) as GalleryRecord[];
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
        cropPosition: normalizeCropPosition({ x: image.crop_x, y: image.crop_y }),
      })),
    }),
  );
}

export async function getAdminGalleries() {
  const supabase = await createServerClient();
  return getAdminGalleryData(supabase);
}

export async function getAdminGalleryData(supabase: SupabaseClient) {
  const data = await loadAdminGalleryRecords(supabase);
  return attachAdminGalleryImageUrls(supabase, data);
}

export async function getProjectBySlug(slug: string, options: { preview?: boolean } = {}) {
  if (options.preview) {
    const { supabase, user } = await getAdminSession();
    if (!user) return undefined;
    const initialQuery = await supabase
      .from("galleries")
      .select(
        "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, cover_image, published, gallery_images(image_url, public_path, alt_text, caption, crop_x, crop_y)",
      )
      .eq("slug", slug)
      .maybeSingle();
    let data: AdminGalleryRecord | null =
      initialQuery.data as unknown as AdminGalleryRecord | null;
    let error = initialQuery.error;
    if (error && isMissingCropColumn(error)) {
      console.warn("Gallery crop settings are unavailable; apply migration 008_image_crop_positions.sql.");
      const fallbackQuery = await supabase
        .from("galleries")
        .select(
          "id, slug, title, category, layout_variant, featured, featured_position, location, shot_at, description, cover_image, published, gallery_images(image_url, public_path, alt_text, caption)",
        )
        .eq("slug", slug)
        .maybeSingle();
      data = fallbackQuery.data as unknown as AdminGalleryRecord | null;
      error = fallbackQuery.error;
    }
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
          crop_x: image.crop_x,
          crop_y: image.crop_y,
          cropPosition: normalizeCropPosition({ x: image.crop_x, y: image.crop_y }),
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
