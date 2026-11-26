import { notFound, redirect } from "next/navigation";
import { PlanForm } from "@/components/PlanForm";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function EditPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  const supabase = await createClient();
  const { data: plan } = await supabase
    .from("plans")
    .select(
      "id, title, plan_year, summary, status, created_by, plan_positions(position_title, requested_count, current_manpower, current_workload, expected_workload, justification, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!plan) notFound();
  if (plan.created_by !== profile.id || !["draft", "returned"].includes(plan.status))
    redirect(`/plans/${id}`);

  const positions = [...plan.plan_positions].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Edit manpower plan</h1>
      <PlanForm plan={plan} positions={positions} />
    </div>
  );
}
