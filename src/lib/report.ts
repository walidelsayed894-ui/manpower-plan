import { FIRST_YEAR, YEARS, isOrg, type Org } from "./planning";
import { fetchPlans, type PlanRow } from "./plans";
import { getUnits } from "./units";

export type ReportParams = { org?: string; status?: string; from?: string; to?: string };

export const REPORT_STATUSES = [
  { value: "active", label: "All except rejected" },
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft or returned" },
  { value: "pending", label: "In approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

function matches(plan: PlanRow, status: string) {
  switch (status) {
    case "all": return true;
    case "draft": return plan.status === "draft" || plan.status === "returned";
    case "pending": return plan.status.startsWith("pending_");
    case "approved":
    case "rejected": return plan.status === status;
    default: return plan.status !== "rejected";
  }
}

// The plans and units behind the Reports tab and its CSV file, so both always agree.
export async function getReport(params: ReportParams) {
  const year = (v: string | undefined, fallback: number) =>
    YEARS.includes(Number(v)) ? Number(v) : fallback;
  const from = year(params.from, FIRST_YEAR);
  const to = Math.max(from, year(params.to, Math.min(from + 4, YEARS.at(-1)!)));
  const status = REPORT_STATUSES.some((s) => s.value === params.status) ? params.status! : "active";
  const org: Org | "all" = isOrg(params.org) ? params.org : "all";

  const [units, all] = await Promise.all([getUnits(), fetchPlans({ from, to })]);
  const shown = units.visible.filter((u) => org === "all" || u.org === org);
  const ids = new Set(shown.map((u) => u.id));
  const inScope = all.filter((p) => ids.has(p.department_id));
  return {
    units, shown, from, to, status, org,
    years: YEARS.filter((y) => y >= from && y <= to),
    inScope,
    plans: inScope.filter((p) => matches(p, status)),
  };
}
