import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { retryStorageCleanup } from "@/lib/storage-cleanup";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const result = await retryStorageCleanup(supabase);
  if (result.error) {
    return NextResponse.json(
      { error: result.error, cleanupPending: true },
      { status: 503 },
    );
  }
  return NextResponse.json({
    cleaned: result.cleaned,
    pending: result.pending,
    cleanupPending: result.pending > 0,
  });
}
