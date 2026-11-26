"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Position, Role } from "@/lib/types";

export type FormState = { error?: string };

export async function savePlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const year = Number(formData.get("plan_year"));
  const summary = String(formData.get("summary") ?? "").trim() || null;
  const intent = String(formData.get("intent") ?? "save");

  let positions: Position[];
  try {
    positions = JSON.parse(String(formData.get("positions") ?? "[]"));
  } catch {
    return { error: "Could not read the positions. Please try again." };
  }

  if (!title) return { error: "Please give the plan a title." };
  if (!Number.isInteger(year)) return { error: "Please enter a valid year." };
  if (positions.length === 0) return { error: "Add at least one position." };
  for (const [i, p] of positions.entries()) {
    const n = i + 1;
    if (!p.position_title?.trim()) return { error: `Position ${n}: enter the position title.` };
    if (!Number.isInteger(p.requested_count) || p.requested_count < 1)
      return { error: `Position ${n}: the number requested must be at least 1.` };
    if (!Number.isInteger(p.current_manpower) || p.current_manpower < 0)
      return { error: `Position ${n}: current manpower must be 0 or more.` };
    if (!p.current_workload?.trim()) return { error: `Position ${n}: describe the current workload.` };
    if (!p.expected_workload?.trim())
      return { error: `Position ${n}: describe the workload expected for the new position.` };
    if (!p.justification?.trim()) return { error: `Position ${n}: enter the justification.` };
  }

  const supabase = await createClient();
  const { data: planId, error } = await supabase.rpc("save_plan", {
    p_id: id,
    p_title: title,
    p_year: year,
    p_summary: summary,
    p_positions: positions,
  });
  if (error) return { error: error.message };

  if (intent === "submit") {
    const { error: submitError } = await supabase.rpc("submit_plan", { p_plan_id: planId });
    if (submitError) return { error: `Saved as draft, but not submitted: ${submitError.message}` };
  }

  revalidatePath("/");
  redirect(`/plans/${planId}`);
}

export async function submitPlan(formData: FormData) {
  const id = String(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_plan", { p_plan_id: id });
  if (error) redirect(`/plans/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/");
  redirect(`/plans/${id}`);
}

export async function deletePlan(formData: FormData) {
  const id = String(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from("plans").delete().eq("id", id);
  if (error) redirect(`/plans/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/");
  redirect("/");
}

export async function reviewPlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id"));
  const action = String(formData.get("decision"));
  const comment = String(formData.get("comment") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_plan", {
    p_plan_id: id,
    p_action: action,
    p_comment: comment,
  });
  if (error) return { error: error.message };

  revalidatePath("/");
  redirect(`/plans/${id}`);
}

// --- Administration ---------------------------------------------------------

export async function addDepartment(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter a department name." };
  const supabase = await createClient();
  const { error } = await supabase.from("departments").insert({ name });
  if (error)
    return { error: error.code === "23505" ? "That department already exists." : error.message };
  revalidatePath("/admin");
  return {};
}

export async function updateUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id"));
  const role = String(formData.get("role")) as Role;
  const department_id = String(formData.get("department_id") ?? "") || null;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user?.id === id && role !== "admin")
    return { error: "You cannot remove your own administrator role." };

  const { data, error } = await supabase
    .from("profiles")
    .update({ role, department_id })
    .eq("id", id)
    .select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Only administrators can change users." };
  revalidatePath("/admin");
  return {};
}
