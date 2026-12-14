import { cache } from "react";
import {
  DEFAULT_SITE_CONTENT,
  type JournalPrinciple,
  type JournalStory,
  siteContentSchema,
} from "@/lib/site-content";
import { createPortfolioImageUrlMap } from "@/lib/portfolio-image-urls";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/public";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export const getSiteContentState = cache(async () => {
  if (!isSupabaseConfigured()) {
    return { content: DEFAULT_SITE_CONTENT, databaseReady: false };
  }

  const { data, error } = await createClient()
    .from("site_appearance")
    .select("site_content")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    if (error.code === "PGRST204" || error.code === "42703") {
      console.warn("Site content settings are unavailable; apply migration 009_site_content.sql.");
      return { content: DEFAULT_SITE_CONTENT, databaseReady: false };
    }
    if (error.code === "PGRST205" || error.code === "42P01") {
      console.warn("Site appearance settings are unavailable; apply migration 003_site_appearance.sql.");
      return { content: DEFAULT_SITE_CONTENT, databaseReady: false };
    }
    console.error("Could not load site content.", error);
    throw new Error("Site content is temporarily unavailable.");
  }

  if (!data || !isRecord(data.site_content)) {
    console.error("The site content setting is missing or invalid.");
    throw new Error("Site content is not configured.");
  }

  let content = DEFAULT_SITE_CONTENT;
  if (Object.keys(data.site_content).length > 0) {
    const parsed = siteContentSchema.safeParse(data.site_content);
    if (!parsed.success) {
      console.error("The saved site content does not match the supported content schema.");
      throw new Error("Site content is temporarily unavailable.");
    }
    content = parsed.data;
  }

  return { content, databaseReady: true };
});

export async function getSiteContent() {
  return (await getSiteContentState()).content;
}

export async function getJournalContentImageUrlMap(
  stories: readonly JournalStory[],
  principles: readonly JournalPrinciple[],
) {
  const paths = [
    ...stories.flatMap((story) => story.imagePath ? [story.imagePath] : []),
    ...principles.flatMap((principle) => principle.imagePath ? [principle.imagePath] : []),
  ];
  if (paths.length === 0) return new Map<string, string>();

  try {
    return await createPortfolioImageUrlMap(createClient(), paths);
  } catch (error) {
    console.error("Could not create secure URLs for journal photographs.", error);
    throw new Error("Journal photographs are temporarily unavailable.");
  }
}
