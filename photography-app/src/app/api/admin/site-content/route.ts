import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { siteContentSchema } from "@/lib/site-content";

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
  return NextResponse.json({ saved: true });
}
