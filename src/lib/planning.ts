// Shared planning constants and calculations (safe for server and browser).
import type { PlanStatus } from "./types";

export const FIRST_YEAR = 2027;
export const LAST_YEAR = 2066;
export const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);

export type Org = "AKH" | "AKUHS";
export const ORGS: { id: Org; name: string }[] = [
  { id: "AKH", name: "Ain Al Khaleej Hospital" },
  { id: "AKUHS", name: "Ain Al Khaleej University of Health Sciences" },
];
export const isOrg = (v: unknown): v is Org => v === "AKH" || v === "AKUHS";

// Staff posts are kept as positions; everything else is an item in one of these categories.
export const STAFFING = "Staffing";
export const ITEM_CATEGORIES = [
  "Medical equipment",
  "Non-medical equipment",
  "Consumables & supplies",
  "IT & software",
  "Training & education",
  "Facilities & renovation",
  "Services & contracts",
  "Other",
];
export const PRIORITIES = ["Essential", "Important", "Desirable"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_STYLE: Record<Priority, string> = {
  Essential: "font-medium text-rose-700",
  Important: "font-medium text-amber-800",
  Desirable: "text-slate-600",
};

const nf = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
export const num = (n: number) => nf.format(n);
export const aed = (n: number) => `AED ${nf.format(n)}`;
export const aedShort = (n: number) =>
  n >= 999_500
    ? `AED ${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
    : n >= 1e3
      ? `AED ${Math.round(n / 1e3)}K`
      : aed(n);

export type CostedPlan = {
  plan_positions: { requested_count: number; unit_cost: number }[];
  plan_items: { quantity: number; unit_cost: number }[];
};
export const staffTotal = (p: CostedPlan) =>
  p.plan_positions.reduce((sum, x) => sum + x.requested_count * x.unit_cost, 0);
export const itemsTotal = (p: CostedPlan) =>
  p.plan_items.reduce((sum, x) => sum + x.quantity * x.unit_cost, 0);
export const planTotal = (p: CostedPlan) => staffTotal(p) + itemsTotal(p);
export const sumPlans = (plans: CostedPlan[]) => plans.reduce((sum, p) => sum + planTotal(p), 0);
export const planLines = (p: CostedPlan) => p.plan_positions.length + p.plan_items.length;

export type UnitState = "none" | "returned" | "draft" | "pending" | "approved" | "rejected";
export const UNIT_STATE: Record<UnitState, { label: string; dot: string }> = {
  none: { label: "Nothing yet", dot: "bg-slate-300" },
  returned: { label: "Returned", dot: "bg-orange-500" },
  draft: { label: "Draft", dot: "bg-slate-500" },
  pending: { label: "In approval", dot: "bg-amber-500" },
  approved: { label: "Approved", dot: "bg-emerald-600" },
  rejected: { label: "Rejected", dot: "bg-rose-600" },
};

// Where a unit stands for a year: the plan needing most attention decides.
export function unitState(plans: { status: PlanStatus }[]): UnitState {
  const has = (s: PlanStatus) => plans.some((p) => p.status === s);
  if (!plans.length) return "none";
  if (has("returned")) return "returned";
  if (has("draft")) return "draft";
  if (plans.some((p) => p.status.startsWith("pending_"))) return "pending";
  return has("approved") ? "approved" : "rejected";
}
