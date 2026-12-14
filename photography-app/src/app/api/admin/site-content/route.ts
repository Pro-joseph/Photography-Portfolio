import { NextResponse } from "next/server";
import { scheduleStorageCleanup } from "@/lib/storage-cleanup";
import { getAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { DEFAULT_SITE_CONTENT, siteContentSchema } from "@/lib/site-content";

export async function PUT(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Studio storage is not configured." }, { status: 503 });
  }
  const { supabase, user } = await getAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
  }

  const input = siteContentSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    const issue = input.error.issues[0];
    return NextResponse.json(
      { error: issue ? `Review ${issue.path.join(".")}: ${issue.message}` : "Review the site content." },
      { status: 400 },
    );
  }

  const { data: current, error: currentError } = await supabase
    .from("site_appearance")
    .select("site_content")
    .eq("id", true)
    .maybeSingle();
  if (currentError) {
    console.error("Could not load the current site content before saving.", currentError);
    return NextResponse.json({ error: "Could not verify the current site content." }, { status: 500 });
  }
  if (
    !current
    || !current.site_content
    || typeof current.site_content !== "object"
    || Array.isArray(current.site_content)
  ) {
    return NextResponse.json({ error: "Site content is not configured." }, { status: 500 });
  }
  let previousContent = DEFAULT_SITE_CONTENT;
  if (Object.keys(current.site_content).length > 0) {
    const parsedCurrentContent = siteContentSchema.safeParse(current.site_content);
    if (!parsedCurrentContent.success) {
      console.error("The current site content does not match the supported content schema.");
      return NextResponse.json({ error: "Could not verify the current site content." }, { status: 500 });
    }
    previousContent = parsedCurrentContent.data;
  }

  const { data, error } = await supabase
    .from("site_appearance")
    .update({ site_content: input.data, updated_at: new Date().toISOString() })
    .eq("id", true)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "42501") {
      return NextResponse.json({ error: "Studio admin access is required." }, { status: 403 });
    }
    if (error.code === "PGRST204" || error.code === "42703") {
      return NextResponse.json(
        { error: "Apply supabase/migrations/009_site_content.sql before saving site content." },
        { status: 503 },
      );
    }
    console.error("Could not save site content.", error);
    return NextResponse.json({ error: "Could not save site content." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Site appearance settings are not initialized." }, { status: 500 });
  }

  const savedImagePaths = new Set([
    ...input.data.pages.journal.stories.map((story) => story.imagePath),
    ...input.data.pages.journal.principles.map((principle) => principle.imagePath),
  ].filter(Boolean));
  const removedImagePaths = Array.from(new Set(
    [
      ...previousContent.pages.journal.stories.map((story) => story.imagePath),
      ...previousContent.pages.journal.principles.map((principle) => principle.imagePath),
    ].filter((path) => path && !savedImagePaths.has(path)),
  ));
  const cleanup = await scheduleStorageCleanup(
    supabase,
    removedImagePaths.map((path) => ({ bucketId: "portfolio-public", path })),
  );
  const warning = cleanup.pending > 0
    ? `${cleanup.pending} removed journal image(s) still need storage cleanup.`
    : cleanup.error;
  return NextResponse.json({ saved: true, warning });
}
