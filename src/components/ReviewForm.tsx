"use client";

import { useActionState } from "react";
import { reviewPlan, type FormState } from "@/app/(app)/actions";
import { LEVELS, type Level } from "@/lib/types";
import { RouteFields } from "./RouteFields";
import { SubmitButton } from "./SubmitButton";

export function ReviewForm({ planId, level }: { planId: string; level: Level }) {
  const [state, action] = useActionState<FormState, FormData>(reviewPlan, {});
  const isFinal = level === "hr";
  const rank = LEVELS.findIndex((l) => l.value === level);
  const higher = LEVELS.slice(rank + 1).map((l) => l.value);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={planId} />
      <input type="hidden" name="final" value={isFinal ? "1" : "0"} />
      <div>
        <label className="label" htmlFor="comment">
          Comment <span className="font-normal text-slate-500">(required to return or reject)</span>
        </label>
        <textarea className="input" id="comment" name="comment" rows={3} />
      </div>

      {!isFinal && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-sm font-medium text-slate-700">If you approve, who is next?</p>
          <RouteFields levels={higher} />
          <p className="mt-2 text-xs text-slate-500">
            They will receive an email with a link to this plan. HR gives the final approval.
          </p>
        </div>
      )}

      {state.error && <p className="rounded-md bg-rose-50 p-2 text-sm text-rose-700">{state.error}</p>}
      <div className="flex flex-wrap gap-3">
        <SubmitButton name="decision" value="approved">
          {isFinal ? "Give final approval" : "Approve and forward"}
        </SubmitButton>
        <SubmitButton name="decision" value="returned" className="btn btn-secondary">
          Return for revision
        </SubmitButton>
        <SubmitButton name="decision" value="rejected" className="btn btn-danger">
          Reject
        </SubmitButton>
      </div>
    </form>
  );
}
