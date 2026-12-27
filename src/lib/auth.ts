import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

export const getProfile = cache(async (): Promise<Profile> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const userId = auth.user.id;
  const load = () =>
    supabase
      .from("profiles")
      .select("id, full_name, email, role, department_id, departments(name)")
      .eq("id", userId)
      .maybeSingle();

  let { data, error } = await load();
  if (!data && !error) {
    // Logins are shared with the other AKUHS apps, so a person's ManPower profile
    // is made the first time they open ManPower rather than when they sign up.
    ({ error } = await supabase.rpc("ensure_profile"));
    if (!error) ({ data, error } = await load());
  }
  if (error) throw new Error(`Could not load your profile: ${error.message}`);
  if (!data) redirect("/login");
  return { ...(data as unknown as Profile), email: auth.user.email?.toLowerCase() ?? null };
});
