import type { NextRequest } from "next/server";
import { STAFFING } from "@/lib/planning";
import { getReport } from "@/lib/report";
import { STATUS_LABEL } from "@/lib/types";

// Text starting with one of these would run as a formula when the file is opened in Excel.
function cell(value: string | number) {
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: NextRequest) {
  const { units, from, to, plans } = await getReport(Object.fromEntries(request.nextUrl.searchParams));
  const rows: (string | number)[][] = [[
    "Organization", "Department", "Sub-department", "Year", "Plan", "Status", "Category", "Item", "Details",
    "Quantity", "Current staff", "Unit cost (AED)", "Total (AED)", "Priority", "Current workload",
    "Expected workload", "Justification",
  ]];
  for (const plan of plans) {
    const unit = units.get(plan.department_id)!;
    const parent = units.parent(unit);
    const start = [
      unit.org, (parent ?? unit).name, parent ? unit.name : "", plan.plan_year, plan.title,
      STATUS_LABEL[plan.status],
    ];
    for (const p of plan.plan_positions)
      rows.push([...start, STAFFING, p.position_title, "", p.requested_count, p.current_manpower, p.unit_cost,
        p.requested_count * p.unit_cost, p.priority, p.current_workload, p.expected_workload, p.justification]);
    for (const x of plan.plan_items)
      rows.push([...start, x.category, x.item, x.details, x.quantity, "", x.unit_cost,
        x.quantity * x.unit_cost, x.priority, "", "", x.justification]);
  }
  // The byte order mark makes Excel read Arabic and accented text correctly.
  return new Response("\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="resource-plan-${from}-${to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
