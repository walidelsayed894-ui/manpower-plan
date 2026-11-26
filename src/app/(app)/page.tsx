import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { PlanStatus } from "@/lib/types";

type PlanRow = {
  id: string;
  title: string;
  plan_year: number;
  status: PlanStatus;
  approver_email: string | null;
  updated_at: string;
  departments: { name: string } | null;
  plan_positions: { requested_count: number }[];
};

function PlanTable({ plans, empty }: { plans: PlanRow[]; empty: string }) {
  if (plans.length === 0) return <p className="py-4 text-sm text-slate-500">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="py-2 pr-4 font-medium">Plan</th>
            <th className="py-2 pr-4 font-medium">Department</th>
            <th className="py-2 pr-4 font-medium">Year</th>
            <th className="py-2 pr-4 text-right font-medium">Positions requested</th>
            <th className="py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {plans.map((plan) => (
            <tr key={plan.id}>
              <td className="py-2.5 pr-4">
                <Link href={`/plans/${plan.id}`} className="font-medium text-indigo-700 hover:underline">
                  {plan.title}
                </Link>
              </td>
              <td className="py-2.5 pr-4 text-slate-600">{plan.departments?.name}</td>
              <td className="py-2.5 pr-4 text-slate-600">{plan.plan_year}</td>
              <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">
                {plan.plan_positions.reduce((sum, p) => sum + p.requested_count, 0)}
              </td>
              <td className="py-2.5">
                <StatusBadge status={plan.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Dashboard() {
  const profile = await getProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("plans")
    .select("id, title, plan_year, status, approver_email, updated_at, departments(name), plan_positions(requested_count)")
    .order("updated_at", { ascending: false });
  const plans = (data ?? []) as unknown as PlanRow[];

  const canCreate = profile.role === "hod" || profile.role === "admin";
  const isWaiting = (p: PlanRow) =>
    p.status.startsWith("pending_") && !!profile.email && p.approver_email === profile.email;
  const waiting = plans.filter(isWaiting);
  const others = plans.filter((p) => !isWaiting(p));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Manpower plans</h1>
        {canCreate && profile.department_id && (
          <Link href="/plans/new" className="btn btn-primary">
            New plan
          </Link>
        )}
      </div>

      {canCreate && !profile.department_id && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {profile.role === "admin"
            ? "Assign yourself a department under Administration if you also need to create plans."
            : "Your account is not assigned to a department yet. An administrator needs to set your department before you can create a plan."}
        </p>
      )}

      {waiting.length > 0 && (
        <section className="card border-indigo-200">
          <h2 className="mb-2 font-medium">Awaiting your approval ({waiting.length})</h2>
          <PlanTable plans={waiting} empty="" />
        </section>
      )}

      <section className="card">
        <h2 className="mb-2 font-medium">
          {profile.role === "hod" && profile.department_id ? "Your department's plans" : "Plans"}
        </h2>
        <PlanTable plans={others} empty="No plans yet." />
      </section>
    </div>
  );
}
