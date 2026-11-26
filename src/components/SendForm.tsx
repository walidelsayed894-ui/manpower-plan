"use client";

import { useActionState } from "react";
import { submitPlan, type FormState } from "@/app/(app)/actions";
import { RouteFields } from "./RouteFields";
import { SubmitButton } from "./SubmitButton";

export function SendForm({ planId, resubmit }: { planId: string; resubmit: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(submitPlan, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={planId} />
      <RouteFields levels={["hod", "dean", "vice_chancellor", "chancellor"]} />
      <p className="text-xs text-slate-500">
        They will receive an email with a link to review and approve this plan.
      </p>
      {state.error && <p className="rounded-md bg-rose-50 p-2 text-sm text-rose-700">{state.error}</p>}
      <SubmitButton>{resubmit ? "Resubmit for approval" : "Submit for approval"}</SubmitButton>
    </form>
  );
}
