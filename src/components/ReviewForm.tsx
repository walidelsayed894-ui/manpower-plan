"use client";

import { useActionState } from "react";
import { reviewPlan, type FormState } from "@/app/(app)/actions";
import { SubmitButton } from "./SubmitButton";

export function ReviewForm({ planId, isFinal }: { planId: string; isFinal: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(reviewPlan, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={planId} />
      <div>
        <label className="label" htmlFor="comment">
          Comment <span className="font-normal text-slate-500">(required to return or reject)</span>
        </label>
        <textarea className="input" id="comment" name="comment" rows={3} />
      </div>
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
