import { redirect } from "next/navigation";
import { PlanForm } from "@/components/PlanForm";
import { getProfile } from "@/lib/auth";

export default async function NewPlanPage() {
  const profile = await getProfile();
  if (!["hod", "admin"].includes(profile.role) || !profile.department_id) redirect("/");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New manpower plan</h1>
        <p className="text-sm text-slate-500">{profile.departments?.name}</p>
      </div>
      <PlanForm />
    </div>
  );
}
