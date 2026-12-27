import { redirect } from "next/navigation";
import { OrgTheme } from "@/components/OrgTheme";
import { PlanForm } from "@/components/PlanForm";
import { getSelection } from "@/lib/units";

export default async function NewPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; unit?: string }>;
}) {
  const { units, year, unit, org } = await getSelection(await searchParams);
  if (!units.plannable.length) redirect("/");
  const selected = unit && units.canPlan(unit.id) ? unit : units.plannable[0];

  return (
    <div className="space-y-4">
      <OrgTheme org={selected.org ?? org} />
      <h1 className="text-3xl font-bold">New plan</h1>
      <PlanForm units={units.plannable} unitId={selected.id} year={year} />
    </div>
  );
}
