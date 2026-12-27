import { notFound, redirect } from "next/navigation";
import { OrgTheme } from "@/components/OrgTheme";
import { PlanForm } from "@/components/PlanForm";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getUnits } from "@/lib/units";

export default async function EditPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [profile, units, supabase] = await Promise.all([getProfile(), getUnits(), createClient()]);
  const { data: plan } = await supabase
    .from("plans")
    .select(
      "id, title, department_id, plan_year, summary, status, created_by, plan_positions(position_title, requested_count, current_manpower, current_workload, expected_workload, justification, unit_cost, priority, sort_order), plan_items(category, item, details, quantity, unit_cost, priority, justification, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!plan) notFound();
  if (plan.created_by !== profile.id || !["draft", "returned"].includes(plan.status))
    redirect(`/plans/${id}`);

  const bySort = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order;
  const unit = units.get(plan.department_id);

  return (
    <div className="space-y-4">
      {unit && <OrgTheme org={unit.org} />}
      <h1 className="text-3xl font-bold">Edit plan</h1>
      <PlanForm
        units={units.plannable}
        unitId={plan.department_id}
        year={plan.plan_year}
        plan={plan}
        positions={[...plan.plan_positions].sort(bySort)}
        items={[...plan.plan_items].sort(bySort)}
      />
    </div>
  );
}
