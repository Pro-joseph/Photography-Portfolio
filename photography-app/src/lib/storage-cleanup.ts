import type { SupabaseClient } from "@supabase/supabase-js";

export type StorageBucket = "portfolio-public" | "portfolio-originals";
export type StorageCleanupItem = { bucketId: StorageBucket; path: string };
export type StorageCleanupResult = {
  cleaned: number;
  pending: number;
  error?: string;
};

type CleanupJob = { id: string; bucket_id: StorageBucket; path: string };

export async function retryStorageCleanup(supabase: SupabaseClient): Promise<StorageCleanupResult> {
  const { data: jobs, error: jobsError } = await supabase
    .from("storage_cleanup_jobs")
    .select("id, bucket_id, path")
    .order("created_at", { ascending: true })
    .limit(500);
  if (jobsError) {
    console.error("Could not load pending storage cleanup jobs.", jobsError);
    return { cleaned: 0, pending: 0, error: "Could not check pending storage cleanup." };
  }

  let cleaned = 0;
  let pending = 0;
  for (const job of (jobs ?? []) as CleanupJob[]) {
    const { error: removeError } = await supabase.storage.from(job.bucket_id).remove([job.path]);
    if (removeError) {
      console.error("Could not remove a pending gallery file.", removeError);
      pending += 1;
      continue;
    }

    const { error: deleteError } = await supabase
      .from("storage_cleanup_jobs")
      .delete()
      .eq("id", job.id);
    if (deleteError) {
      console.error("Could not mark a storage cleanup job complete.", deleteError);
      pending += 1;
      continue;
    }
    cleaned += 1;
  }

  const { count, error: countError } = await supabase
    .from("storage_cleanup_jobs")
    .select("id", { count: "exact", head: true });
  if (countError) {
    console.error("Could not verify remaining storage cleanup jobs.", countError);
    return {
      cleaned,
      pending,
      error: "Could not verify pending storage cleanup.",
    };
  }
  return { cleaned, pending: Math.max(pending, count ?? 0) };
}

export async function scheduleStorageCleanup(
  supabase: SupabaseClient,
  items: StorageCleanupItem[],
): Promise<StorageCleanupResult> {
  const uniqueItems = Array.from(
    new Map(items.map((item) => [`${item.bucketId}:${item.path}`, item])).values(),
  );
  if (uniqueItems.length === 0) return { cleaned: 0, pending: 0 };

  const { error } = await supabase.from("storage_cleanup_jobs").upsert(
    uniqueItems.map(({ bucketId, path }) => ({ bucket_id: bucketId, path })),
    { onConflict: "bucket_id,path" },
  );
  if (!error) return retryStorageCleanup(supabase);

  console.error("Could not queue files for storage cleanup.", error);
  let cleaned = 0;
  let pending = 0;
  for (const item of uniqueItems) {
    const { error: removeError } = await supabase.storage.from(item.bucketId).remove([item.path]);
    if (removeError) {
      console.error("Could not directly remove an orphaned gallery file.", removeError);
      pending += 1;
    } else {
      cleaned += 1;
    }
  }
  return {
    cleaned,
    pending,
    error: "Cleanup could not be recorded for retry; direct removal was attempted.",
  };
}
