import Link from "next/link";
import { OrgTheme } from "@/components/OrgTheme";
import { PlanTable } from "@/components/PlanTable";
import { fetchPlans } from "@/lib/plans";
import { getSelection } from "@/lib/units";

export default async function PlansPage() {
  const [{ units, org }, plans] = await Promise.all([getSelection({}), fetchPlans()]);
  return (
    <div className="space-y-5">
      <OrgTheme org={org} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Plans</h1>
        {units.plannable.length > 0 && (
          <Link href="/plans/new" className="btn btn-primary">New plan</Link>
        )}
      </div>
      {plans.length ? <PlanTable plans={plans} units={units} /> : <p className="empty">No plans yet.</p>}
    </div>
  );
}
