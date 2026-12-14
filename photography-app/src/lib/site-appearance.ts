import { cache } from "react";
import {
  DEFAULT_SITE_APPEARANCE,
  siteAppearanceImageSlots,
  type SiteAppearance,
  type SiteAppearanceImageColumn,
} from "@/lib/site-appearance-config";
import { normalizeCropPosition } from "@/lib/image-crop";
import {
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/public";
import { createPortfolioImageUrlMap } from "@/lib/portfolio-image-urls";
import { site } from "@/lib/site";
import type { SupabaseClient } from "@supabase/supabase-js";

type SiteAppearanceRow = Record<SiteAppearanceImageColumn, string | null> & {
  image_crops?: unknown;
  page_color: string;
  surface_color: string;
  text_color: string;
  accent_color: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function loadSiteName(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("site_appearance")
    .select("site_name")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    if (error.code === "PGRST204" || error.code === "42703") {
      console.warn("The site name setting is unavailable; apply migration 005_site_name.sql.");
      return { siteName: site.name, siteNameDatabaseReady: false };
    }
    if (error.code === "PGRST205" || error.code === "42P01") {
      console.warn("Site appearance settings are unavailable; apply migration 003_site_appearance.sql.");
      return { siteName: site.name, siteNameDatabaseReady: false };
    }
    console.error("Could not load the site name.", error);
    throw new Error("The site name is temporarily unavailable.");
  }

  if (!data || typeof data.site_name !== "string" || !data.site_name.trim()) {
    console.error("The site name setting is missing or invalid.");
    throw new Error("The site name is not configured.");
  }

  return { siteName: data.site_name, siteNameDatabaseReady: true };
}

export const getSiteName = cache(async () => {
  if (!isSupabaseConfigured()) return site.name;
  return (await loadSiteName(createClient())).siteName;
});

export const getSiteAppearanceState = cache(async () => {
  if (!isSupabaseConfigured()) {
    return {
      appearance: DEFAULT_SITE_APPEARANCE,
      customImageIds: [],
      databaseReady: false,
      imageCropSettingsReady: false,
      mobileHeroImageReady: false,
      brandAssetsReady: false,
      siteName: site.name,
      siteNameDatabaseReady: false,
    };
  }

  const supabase = createClient();
  const appearanceImageColumns = siteAppearanceImageSlots.map((slot) => slot.column).join(", ");
  const withoutBrandImageColumns = siteAppearanceImageSlots
    .filter((slot) => (
      slot.id !== "siteLogo"
      && slot.id !== "siteIcon"
    ))
    .map((slot) => slot.column)
    .join(", ");
  const legacyAppearanceImageColumns = siteAppearanceImageSlots
    .filter((slot) => (
      slot.id !== "homeHeroMobile"
      && slot.id !== "siteLogo"
      && slot.id !== "siteIcon"
    ))
    .map((slot) => slot.column)
    .join(", ");
  const colorColumns = "page_color, surface_color, text_color, accent_color";
  const appearanceColumns = `${appearanceImageColumns}, ${colorColumns}`;
  const withoutBrandAppearanceColumns = `${withoutBrandImageColumns}, ${colorColumns}`;
  const legacyAppearanceColumns = `${legacyAppearanceImageColumns}, ${colorColumns}`;
  const initialQuery = await supabase
    .from("site_appearance")
    .select(`${appearanceColumns}, image_crops`)
    .eq("id", true)
    .maybeSingle();
  let data: SiteAppearanceRow | null = initialQuery.data as unknown as SiteAppearanceRow | null;
  let error = initialQuery.error;
  let imageCropSettingsReady = true;
  let mobileHeroImageReady = true;
  let brandAssetsReady = true;
  if (error && (error.code === "42703" || error.code === "PGRST204")) {
    const fallbackWithoutBrand = await supabase
      .from("site_appearance")
      .select(`${withoutBrandAppearanceColumns}, image_crops`)
      .eq("id", true)
      .maybeSingle();
    data = fallbackWithoutBrand.data as unknown as SiteAppearanceRow | null;
    error = fallbackWithoutBrand.error;
    brandAssetsReady = false;
    if (!error) {
      console.warn("Site logo and icon settings are unavailable; apply migration 012_brand_logo_and_icon.sql.");
    }
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      const fallbackWithoutMobile = await supabase
        .from("site_appearance")
        .select(`${legacyAppearanceColumns}, image_crops`)
        .eq("id", true)
        .maybeSingle();
      data = fallbackWithoutMobile.data as unknown as SiteAppearanceRow | null;
      error = fallbackWithoutMobile.error;
      mobileHeroImageReady = false;
      if (!error) {
        console.warn("Mobile homepage hero images are unavailable; apply migration 011_mobile_hero_image.sql.");
      }
      if (error && (error.code === "42703" || error.code === "PGRST204")) {
        console.warn("Image crop settings are unavailable; apply migration 008_image_crop_positions.sql.");
        const fallbackWithoutCrops = await supabase
          .from("site_appearance")
          .select(legacyAppearanceColumns)
          .eq("id", true)
          .maybeSingle();
        data = fallbackWithoutCrops.data as unknown as SiteAppearanceRow | null;
        error = fallbackWithoutCrops.error;
        imageCropSettingsReady = false;
      }
    }
  }

  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") {
      console.warn("Site appearance settings are unavailable; apply migration 003_site_appearance.sql.");
      return {
        appearance: DEFAULT_SITE_APPEARANCE,
        customImageIds: [],
        databaseReady: false,
        imageCropSettingsReady: false,
        mobileHeroImageReady: false,
        brandAssetsReady: false,
        siteName: site.name,
        siteNameDatabaseReady: false,
      };
    }
    console.error("Could not load site appearance settings.", error);
    throw new Error("Site appearance settings are temporarily unavailable.");
  }

  if (!data) {
    console.error("The default site appearance settings row is missing.");
    throw new Error("Site appearance settings are not initialized.");
  }

  const row = data as SiteAppearanceRow;
  const images: SiteAppearance["images"] = { ...DEFAULT_SITE_APPEARANCE.images };
  const imageCrops: SiteAppearance["imageCrops"] = { ...DEFAULT_SITE_APPEARANCE.imageCrops };
  if (imageCropSettingsReady && isRecord(row.image_crops)) {
    for (const slot of siteAppearanceImageSlots) {
      imageCrops[slot.id] = normalizeCropPosition(row.image_crops[slot.id]);
    }
  }
  const customImagePaths = siteAppearanceImageSlots.flatMap((slot) => {
    const path = row[slot.column];
    return path ? [path] : [];
  });
  let signedUrls: Map<string, string>;
  try {
    signedUrls = await createPortfolioImageUrlMap(supabase, customImagePaths);
  } catch (error) {
    console.error("Could not create public site image URLs.", error);
    throw new Error("Site appearance images are temporarily unavailable.");
  }
  for (const slot of siteAppearanceImageSlots) {
    const path = row[slot.column];
    if (path) {
      const signedUrl = signedUrls.get(path);
      if (!signedUrl) throw new Error(`Could not create a signed URL for ${slot.id}.`);
      images[slot.id] = signedUrl;
    }
  }
  if (!row.hero_mobile_image_path) {
    images.homeHeroMobile = images.homeHero;
  }

  const siteNameState = await loadSiteName(supabase);
  return {
    appearance: {
      images,
      imageCrops,
      colors: {
        page: row.page_color,
        surface: row.surface_color,
        text: row.text_color,
        accent: row.accent_color,
      },
    },
    customImageIds: siteAppearanceImageSlots
      .filter((slot) => Boolean(row[slot.column]))
      .map((slot) => slot.id),
    databaseReady: true,
    imageCropSettingsReady,
    mobileHeroImageReady,
    brandAssetsReady,
    ...siteNameState,
  };
});

export async function getSiteAppearance() {
  return (await getSiteAppearanceState()).appearance;
}
