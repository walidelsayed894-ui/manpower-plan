"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { notifyApprover } from "@/lib/notify";
import { ITEM_CATEGORIES, PRIORITIES, isOrg } from "@/lib/planning";
import { LEVEL_LABEL, type Item, type Level, type Position, type Role } from "@/lib/types";

export type FormState = { error?: string };

const validCost = (n: number) => Number.isFinite(n) && n >= 0;

export async function savePlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const year = Number(formData.get("plan_year"));
  const summary = String(formData.get("summary") ?? "").trim() || null;

  const department = String(formData.get("department_id") ?? "") || null;

  let positions: Position[];
  let items: Item[];
  try {
    positions = JSON.parse(String(formData.get("positions") ?? "[]"));
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { error: "Could not read the plan. Please try again." };
  }

  if (!title) return { error: "Please give the plan a title." };
  if (!Number.isInteger(year)) return { error: "Please enter a valid year." };
  if (positions.length + items.length === 0)
    return { error: "Add at least one staff post or item." };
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
    if (!validCost(p.unit_cost)) return { error: `Position ${n}: enter the cost as 0 or more.` };
    if (!PRIORITIES.includes(p.priority)) return { error: `Position ${n}: choose a priority.` };
  }
  for (const [i, x] of items.entries()) {
    const n = i + 1;
    if (!x.item?.trim()) return { error: `Item ${n}: enter the item or resource.` };
    if (!ITEM_CATEGORIES.includes(x.category)) return { error: `Item ${n}: choose a category.` };
    if (!Number.isInteger(x.quantity) || x.quantity < 1)
      return { error: `Item ${n}: the quantity must be at least 1.` };
    if (!validCost(x.unit_cost)) return { error: `Item ${n}: enter the cost as 0 or more.` };
    if (!PRIORITIES.includes(x.priority)) return { error: `Item ${n}: choose a priority.` };
  }

  const supabase = await createClient();
  const { data: planId, error } = await supabase.rpc("save_plan", {
    p_id: id,
    p_title: title,
    p_year: year,
    p_summary: summary,
    p_positions: positions,
    p_items: items,
    p_department_id: department,
  });
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  redirect(`/plans/${planId}`);
}

const yearList = (years: number[]) =>
  years.length > 2 && years.at(-1)! - years[0] === years.length - 1
    ? `${years[0]} to ${years.at(-1)}`
    : years.join(", ");

// Copies last year's plan of a unit into the chosen year as a draft.
export async function copyFromYear(formData: FormData) {
  const year = Number(formData.get("year"));
  const back = String(formData.get("back") ?? "/");
  const to = back.startsWith("/") && !back.startsWith("//") ? back : "/";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_plan", {
    p_plan_id: String(formData.get("id")),
    p_from: year,
    p_to: year,
  });
  revalidatePath("/", "layout");
  const message = error
    ? `error=${encodeURIComponent(error.message)}`
    : `notice=${encodeURIComponent(data.length ? `Copied to ${year} as a draft.` : `There is already a ${year} plan.`)}`;
  redirect(`${to}${to.includes("?") ? "&" : "?"}${message}`);
}

// Repeats a plan every year up to the chosen one.
export async function repeatPlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id"));
  const from = Number(formData.get("from"));
  const until = Number(formData.get("until"));
  if (!until) return { error: "Choose the last year." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_plan", { p_plan_id: id, p_from: from, p_to: until });
  if (error) return { error: error.message };

  const created = data as number[];
  const skipped = until - from + 1 - created.length;
  revalidatePath("/", "layout");
  if (!created.length) return { error: "Every one of those years already has a plan." };
  const notice =
    `Drafts created for ${yearList(created)}.` +
    (skipped ? ` ${skipped} year${skipped === 1 ? "" : "s"} left as they were because they already have a plan.` : "");
  redirect(`/plans/${id}?notice=${encodeURIComponent(notice)}`);
}

// Emails the next approver a sign-in link to the plan and returns a notice for the sender.
async function sendLink(email: string, level: Level, planId: string) {
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const failure = await notifyApprover(email, planId, origin);
  const who = `${LEVEL_LABEL[level]} (${email})`;
  return failure
    ? `Sent to ${who}, but the email could not be delivered (${failure}). Please share this page's link with them.`
    : `Sent to ${who}. They have been emailed a link to this plan.`;
}

export async function submitPlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id"));
  const level = String(formData.get("level") ?? "") as Level;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!level) return { error: "Choose the next approval level." };
  if (!email) return { error: "Enter the approver's email address." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_plan", { p_plan_id: id, p_level: level, p_email: email });
  if (error) return { error: error.message };

  const notice = await sendLink(email, level, id);
  revalidatePath("/", "layout");
  redirect(`/plans/${id}?notice=${encodeURIComponent(notice)}`);
}

export async function deletePlan(formData: FormData) {
  const id = String(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from("plans").delete().eq("id", id);
  if (error) redirect(`/plans/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/", "layout");
  redirect("/");
}

export async function reviewPlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id"));
  const action = String(formData.get("decision"));
  const comment = String(formData.get("comment") ?? "");
  const isFinal = formData.get("final") === "1";
  const forward = action === "approved" && !isFinal;
  const level = String(formData.get("level") ?? "") as Level;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (forward && !level) return { error: "Choose the level to forward the plan to." };
  if (forward && !email) return { error: "Enter the next approver's email address." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_plan", {
    p_plan_id: id,
    p_action: action,
    p_comment: comment,
    p_next_level: forward ? level : null,
    p_next_email: forward ? email : null,
  });
  if (error) return { error: error.message };

  const notice = forward ? await sendLink(email, level, id) : "";
  revalidatePath("/", "layout");
  redirect(`/plans/${id}${notice ? `?notice=${encodeURIComponent(notice)}` : ""}`);
}

// --- Administration ---------------------------------------------------------

// Adds a department, a sub-department, or both at once.
export async function addUnit(_prev: FormState, formData: FormData): Promise<FormState> {
  const org = formData.get("org");
  const choice = String(formData.get("department") ?? "");
  const newName = String(formData.get("new_department") ?? "").trim();
  const sub = String(formData.get("sub") ?? "").trim();
  if (!isOrg(org)) return { error: "Choose the organization." };
  if (!choice) return { error: "Choose a department, or “Add a new department”." };
  if (choice === "new" && !newName) return { error: "Enter the new department's name." };
  if (choice !== "new" && !sub) return { error: "Enter the sub-department's name." };

  const supabase = await createClient();
  let parent = choice;
  if (choice === "new") {
    const { data, error } = await supabase
      .from("departments").insert({ org, name: newName }).select("id").single();
    if (error)
      return { error: error.code === "23505" ? `${newName} already exists in ${org}.` : error.message };
    parent = data.id;
  }
  if (sub) {
    const { error } = await supabase.from("departments").insert({ org, parent_id: parent, name: sub });
    if (error) return { error: error.code === "23505" ? `${sub} already exists there.` : error.message };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function editUnit(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id"));
  const supabase = await createClient();

  if (formData.get("intent") === "remove") {
    const { count } = await supabase
      .from("profiles").select("id", { count: "exact", head: true }).eq("department_id", id);
    if (count) return { error: "People are linked to it. Move them to another department first." };
    const { data, error } = await supabase.from("departments").delete().eq("id", id).select("id");
    if (error)
      return {
        error: error.code === "23503" ? "It has plans or sub-departments. Remove those first." : error.message,
      };
    if (!data.length) return { error: "Only administrators can remove departments." };
  } else {
    const name = String(formData.get("name") ?? "").trim();
    if (!name) return { error: "Enter a name." };
    const { data, error } = await supabase.from("departments").update({ name }).eq("id", id).select("id");
    if (error) return { error: error.code === "23505" ? "That name is already used there." : error.message };
    if (!data.length) return { error: "Only administrators can rename departments." };
  }
  revalidatePath("/", "layout");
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
  revalidatePath("/", "layout");
  return {};
}
