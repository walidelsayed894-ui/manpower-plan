"use client";

import { useActionState } from "react";
import { repeatPlan, type FormState } from "@/app/(app)/actions";
import { FIRST_YEAR, YEARS } from "@/lib/planning";
import { SubmitButton } from "./SubmitButton";

export function RepeatForm({ planId, year }: { planId: string; year: number }) {
  const [state, action] = useActionState<FormState, FormData>(repeatPlan, {});
  const from = Math.max(year + 1, FIRST_YEAR);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={planId} />
      <input type="hidden" name="from" value={from} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="label">Repeat this plan every year until</span>
          <select className="input" name="until" defaultValue="" required>
            <option value="" disabled>Choose a year…</option>
            {YEARS.filter((y) => y >= from).map((y) => <option key={y}>{y}</option>)}
          </select>
        </label>
        <SubmitButton className="btn btn-secondary bg-white!">Create drafts</SubmitButton>
      </div>
      <p className="text-sm text-slate-600">Years that already have a plan are left as they are.</p>
      {state.error && <p role="alert" className="text-rose-700">{state.error}</p>}
    </form>
  );
}
