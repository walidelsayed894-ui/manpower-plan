import Link from "next/link";
import { aed, planTotal } from "@/lib/planning";
import type { PlanRow } from "@/lib/plans";
import type { Units } from "@/lib/units";
import { StatusBadge } from "./StatusBadge";

export function PlanTable({ plans, units }: { plans: PlanRow[]; units: Units }) {
  return (
    <div className="overflow-x-auto">
      <table className="data min-w-2xl">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Department</th>
            <th>Year</th>
            <th className="n">Staff posts</th>
            <th className="n">Total</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {plans.map((plan) => {
            const unit = units.get(plan.department_id);
            return (
              <tr key={plan.id}>
                <td>
                  <Link href={`/plans/${plan.id}`} className="font-medium text-brand hover:underline">
                    {plan.title}
                  </Link>
                </td>
                <td>{unit && `${unit.org} · ${unit.name}`}</td>
                <td>{plan.plan_year}</td>
                <td className="n">{plan.plan_positions.reduce((sum, p) => sum + p.requested_count, 0)}</td>
                <td className="n">{aed(planTotal(plan))}</td>
                <td><StatusBadge status={plan.status} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
