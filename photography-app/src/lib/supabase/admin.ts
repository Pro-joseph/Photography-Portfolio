import { createClient } from "@/lib/supabase/server";

export async function getAdminSession() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    console.error("Could not verify the studio session.", error);
    return { supabase, user: null };
  }
  const user = data.user?.app_metadata?.role === "admin" ? data.user : null;
  return { supabase, user };
}
