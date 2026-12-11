"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

export async function signIn(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your studio email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Those sign-in details could not be verified." };

  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || data.user?.app_metadata?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "This account does not have studio administrator access." };
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Could not sign out of the studio.", error);
    throw new Error("Could not sign out. Please try again.");
  }
  redirect("/admin/login");
}
