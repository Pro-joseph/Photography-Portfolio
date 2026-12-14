import { LoginForm } from "@/app/admin/login/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getSiteAppearance, getSiteName } from "@/lib/site-appearance";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const siteName = await getSiteName();
  return { title: { absolute: `${siteName} — Studio login` } };
}

export default async function AdminLoginPage() {
  const [siteName, appearance] = await Promise.all([getSiteName(), getSiteAppearance()]);
  return (
    <LoginForm
      configured={isSupabaseConfigured()}
      logoSrc={appearance.images.siteLogo || undefined}
      siteName={siteName}
    />
  );
}
