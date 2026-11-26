import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

export const getProfile = cache(async (): Promise<Profile> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, department_id, departments(name)")
    .eq("id", auth.user.id)
    .single();
  if (!data) redirect("/login");
  return { ...(data as unknown as Profile), email: auth.user.email?.toLowerCase() ?? null };
});
