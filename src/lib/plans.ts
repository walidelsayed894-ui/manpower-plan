import { createClient } from "./supabase/server";
import type { Item, PlanStatus, Position } from "./types";

export type PlanRow = {
  id: string;
  title: string;
  department_id: string;
  plan_year: number;
  status: PlanStatus;
  approver_email: string | null;
  updated_at: string;
  plan_positions: (Position & { id: string; sort_order: number })[];
  plan_items: (Item & { id: string; sort_order: number })[];
};

const PAGE = 500;

// Every plan the signed-in person may read, newest change first. Row level security decides
// what that is; reading in pages keeps totals right past the API's row limit.
export async function fetchPlans(filter: { from?: number; to?: number; department?: string } = {}) {
  const supabase = await createClient();
  const rows: PlanRow[] = [];
  for (let start = 0; ; start += PAGE) {
    let query = supabase
      .from("plans")
      .select(
        "id, title, department_id, plan_year, status, approver_email, updated_at, plan_positions(id, position_title, requested_count, current_manpower, current_workload, expected_workload, justification, unit_cost, priority, sort_order), plan_items(id, category, item, details, quantity, unit_cost, priority, justification, sort_order)",
      )
      .order("updated_at", { ascending: false })
      .order("id")
      .range(start, start + PAGE - 1);
    if (filter.from) query = query.gte("plan_year", filter.from);
    if (filter.to) query = query.lte("plan_year", filter.to);
    if (filter.department) query = query.eq("department_id", filter.department);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    rows.push(...(data as unknown as PlanRow[]));
    if (data.length < PAGE) break;
  }
  for (const p of rows) {
    p.plan_positions.sort((a, b) => a.sort_order - b.sort_order);
    p.plan_items.sort((a, b) => a.sort_order - b.sort_order);
  }
  return rows;
}
