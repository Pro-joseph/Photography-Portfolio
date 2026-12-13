import { LoginForm } from "@/app/admin/login/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { getSiteName } from "@/lib/site-appearance";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const siteName = await getSiteName();
  return { title: { absolute: `${siteName} — Studio login` } };
}

export default async function AdminLoginPage() {
  const siteName = await getSiteName();
  return <LoginForm configured={isSupabaseConfigured()} siteName={siteName} />;
}
