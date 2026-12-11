import { LoginForm } from "@/app/admin/login/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

export default function AdminLoginPage() {
  return <LoginForm configured={isSupabaseConfigured()} />;
}
