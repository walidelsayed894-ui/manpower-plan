import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewForm } from "@/components/ReviewForm";
import { SendForm } from "@/components/SendForm";
import { StatusBadge } from "@/components/StatusBadge";
import { SubmitButton } from "@/components/SubmitButton";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LEVEL_LABEL, STATUS_LEVEL, type Level, type PlanStatus, type Position } from "@/lib/types";
import { deletePlan } from "../../actions";

type Approval = {
  id: string;
  stage: PlanStatus;
  action: "submitted" | "approved" | "rejected" | "returned";
  comment: string | null;
  created_at: string;
  sent_to_level: Level | null;
  sent_to_email: string | null;
  profiles: { full_name: string | null; email: string | null } | null;
};

export default async function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { id } = await params;
  const { error, notice } = await searchParams;
  const profile = await getProfile();
  const supabase = await createClient();

  const { data: plan } = await supabase
    .from("plans")
    .select(
      "id, title, plan_year, summary, status, approver_email, created_by, submitted_at, departments(name), creator:profiles!plans_created_by_fkey(full_name, email), plan_positions(position_title, requested_count, current_manpower, current_workload, expected_workload, justification, sort_order), plan_approvals(id, stage, action, comment, created_at, sent_to_level, sent_to_email, profiles(full_name, email))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!plan) notFound();

  const status = plan.status as PlanStatus;
  const department = plan.departments as unknown as { name: string } | null;
  const creator = plan.creator as unknown as { full_name: string | null; email: string | null } | null;
  const positions = [...(plan.plan_positions as (Position & { sort_order: number })[])].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const approvals = [...(plan.plan_approvals as unknown as Approval[])].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );

  // The reviewer's comment is what the preparer needs after a return or rejection.
  const lastDecision =
    status === "returned" || status === "rejected"
      ? approvals.filter((a) => a.action === status).at(-1)
      : undefined;

  const isOwner = plan.created_by === profile.id;
  const canEdit = isOwner && (status === "draft" || status === "returned");
  const level = STATUS_LEVEL[status];
  const canReview = !!level && !!profile.email && plan.approver_email === profile.email;
  const totalRequested = positions.reduce((sum, p) => sum + p.requested_count, 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm text-slate-500 hover:underline">← All plans</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{plan.title}</h1>
            <p className="text-sm text-slate-500">
              {department?.name} · {plan.plan_year} · prepared by {creator?.full_name ?? creator?.email}
            </p>
          </div>
          <StatusBadge status={status} />
        </div>
      </div>

      {error && <p className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      {notice && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>
      )}

      {lastDecision && (
        <section className="card border-orange-200 text-sm">
          <h2 className="mb-1 text-base font-medium">
            {status === "returned" ? "Returned for revision" : "Rejected"} by{" "}
            {lastDecision.profiles?.full_name ?? lastDecision.profiles?.email}
          </h2>
          <p className="whitespace-pre-wrap text-slate-700">{lastDecision.comment}</p>
        </section>
      )}

      {canEdit && (
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-medium">Submit for approval</h2>
            <div className="flex items-center gap-2">
              <Link href={`/plans/${plan.id}/edit`} className="btn btn-secondary">Edit plan</Link>
              {status === "draft" && (
                <form action={deletePlan}>
                  <input type="hidden" name="id" value={plan.id} />
                  <SubmitButton className="btn text-rose-600 hover:bg-rose-50">Delete draft</SubmitButton>
                </form>
              )}
            </div>
          </div>
          <SendForm planId={plan.id} resubmit={status === "returned"} />
        </section>
      )}

      {canReview && level && (
        <section className="card border-indigo-200">
          <h2 className="mb-3 font-medium">Your decision as {LEVEL_LABEL[level]}</h2>
          <ReviewForm planId={plan.id} level={level} />
        </section>
      )}

      {plan.summary && (
        <section className="card">
          <h2 className="mb-1 font-medium">Summary</h2>
          <p className="whitespace-pre-wrap text-sm text-slate-700">{plan.summary}</p>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-medium">
          Requested positions ({totalRequested} across {positions.length}{" "}
          {positions.length === 1 ? "role" : "roles"})
        </h2>
        {positions.map((p, i) => (
          <article key={i} className="card space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium">{p.position_title}</h3>
              <div className="flex gap-4 text-sm text-slate-600">
                <span>Requested: <strong className="text-slate-900">{p.requested_count}</strong></span>
                <span>Current manpower: <strong className="text-slate-900">{p.current_manpower}</strong></span>
              </div>
            </div>
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <div className="label">Workload of current manpower</div>
                <p className="whitespace-pre-wrap text-slate-700">{p.current_workload}</p>
              </div>
              <div>
                <div className="label">Expected workload of the requested position</div>
                <p className="whitespace-pre-wrap text-slate-700">{p.expected_workload}</p>
              </div>
            </div>
            <div className="text-sm">
              <div className="label">Justification</div>
              <p className="whitespace-pre-wrap text-slate-700">{p.justification}</p>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
