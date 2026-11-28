import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { supabaseConfig } from "./supabase-config.js";

export const supabase = createClient(
  supabaseConfig.url,
  supabaseConfig.publishableKey,
);

export async function getCurrentProfile() {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Please sign in to continue.");

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, email, role, first_name, last_name, is_active")
    .eq("auth_user_id", authData.user.id)
    .maybeSingle();

  if (error) throw error;
  if (!profile || !profile.is_active)
    throw new Error("Your account profile is missing or inactive.");

  return { ...profile, ok: true };
}
