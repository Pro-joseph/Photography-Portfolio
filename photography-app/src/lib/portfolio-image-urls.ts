import type { SupabaseClient } from "@supabase/supabase-js";

export const SIGNED_IMAGE_URL_TTL_SECONDS = 60 * 60 * 24 * 7;

export async function createPortfolioImageUrlMap(
  supabase: SupabaseClient,
  paths: readonly string[],
  expiresIn = SIGNED_IMAGE_URL_TTL_SECONDS,
) {
  const uniquePaths = Array.from(new Set(paths));
  if (!uniquePaths.length) return new Map<string, string>();

  const { data, error } = await supabase.storage
    .from("portfolio-public")
    .createSignedUrls(uniquePaths, expiresIn);
  if (error) throw error;

  const urls = new Map<string, string>();
  for (const image of data ?? []) {
    if (image.path && image.signedUrl) urls.set(image.path, image.signedUrl);
  }
  const missingPath = uniquePaths.find((path) => !urls.has(path));
  if (missingPath) {
    throw new Error(`Could not create a signed URL for portfolio image ${missingPath}.`);
  }
  return urls;
}
