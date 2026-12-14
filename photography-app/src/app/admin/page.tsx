import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminWorkspace } from "@/components/admin-workspace";
import { getAdminGalleries } from "@/lib/projects";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getAdminSession } from "@/lib/supabase/admin";
import { getSiteAppearanceState, getSiteName } from "@/lib/site-appearance";
import {
  getJournalContentImageUrlMap,
  getSiteContentState,
} from "@/lib/site-content-data";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const siteName = await getSiteName();
  return { title: { absolute: `Studio — ${siteName}` } };
}

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return (
      <main className="admin-page">
        <section className="admin-setup">
          <p className="eyebrow">SVM · Studio</p>
          <h1>Your studio is almost ready.</h1>
          <p>
            Connect a Supabase project to create galleries, upload photographs, and manage site
            appearance. Add
            <code> NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
            to <code>.env.local</code>, then apply the Supabase migrations listed in the project README.
          </p>
          <p>Setup details are in the project README.</p>
          <Link className="text-link" href="/">Back to the public portfolio ↗</Link>
        </section>
      </main>
    );
  }

  const { user } = await getAdminSession();
  if (!user) redirect("/admin/login");
  const [galleries, appearanceState, contentState] = await Promise.all([
    getAdminGalleries(),
    getSiteAppearanceState(),
    getSiteContentState(),
  ]);
  const storyImageUrls = Object.fromEntries(
    await getJournalContentImageUrlMap(
      contentState.content.pages.journal.stories,
      contentState.content.pages.journal.principles,
    ),
  );

  return (
    <main className="admin-page admin-page-studio">
      <AdminWorkspace
        databaseReady={appearanceState.databaseReady}
        initialAppearance={appearanceState.appearance}
        initialCustomImageIds={appearanceState.customImageIds}
        initialSiteName={appearanceState.siteName}
        initialGalleries={galleries}
        imageCropSettingsReady={appearanceState.imageCropSettingsReady}
        mobileHeroImageReady={appearanceState.mobileHeroImageReady}
        brandAssetsReady={appearanceState.brandAssetsReady}
        siteNameDatabaseReady={appearanceState.siteNameDatabaseReady}
        initialContent={contentState.content}
        initialImageUrls={storyImageUrls}
        contentDatabaseReady={contentState.databaseReady}
      />
    </main>
  );
}
