"use client";

import { useActionState, useState } from "react";
import { addUnit, editUnit, updateUser, type FormState } from "@/app/(app)/actions";
import { keepOnSubmit } from "@/lib/keepOnSubmit";
import type { Org } from "@/lib/planning";
import { ROLE_LABEL, type Profile, type Role, type Unit } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";
import { UnitOptions } from "./UnitOptions";

function FormError({ state }: { state: FormState }) {
  return state.error ? <p role="alert" className="mt-1 text-rose-700">{state.error}</p> : null;
}

export function AddUnitForm({ org, departments }: { org: Org; departments: Unit[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addUnit, {});
  const [choice, setChoice] = useState("");
  return (
    <form onSubmit={keepOnSubmit(action)} className="space-y-3">
      <input type="hidden" name="org" value={org} />
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block">
          <span className="label">2. Department</span>
          <select className="input" name="department" value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">Choose a department…</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            <option value="new">+ Add a new department</option>
          </select>
        </label>
        {choice === "new" && (
          <label className="block">
            <span className="label">New department name</span>
            <input className="input" name="new_department" maxLength={100} required placeholder="e.g. Cardiology" />
          </label>
        )}
        <label className="block">
          <span className="label">3. Sub-department{choice === "new" && " (optional)"}</span>
          <input className="input" name="sub" maxLength={100} placeholder="Name of the new sub-department" />
        </label>
      </div>
      <SubmitButton busy={pending}>{choice === "new" ? "Add department" : "Add sub-department"}</SubmitButton>
      <FormError state={state} />
    </form>
  );
}

export function UnitRow({ unit, heads }: { unit: Unit; heads: string }) {
  const [state, action] = useActionState<FormState, FormData>(editUnit, {});
  const [sure, setSure] = useState(false);
  return (
    <li className={`px-4 py-2.5 ${unit.parent_id ? "bg-brand-soft pl-11" : ""}`}>
      <form action={action} className="grid items-center gap-2.5 md:grid-cols-[2fr_1.4fr_auto]">
        <input type="hidden" name="id" value={unit.id} />
        <input className="input" name="name" key={unit.name} defaultValue={unit.name} maxLength={100} aria-label="Name" />
        <span className="text-slate-600">{heads ? `Head: ${heads}` : "No head linked"}</span>
        <span className="flex gap-2">
          <SubmitButton name="intent" value="rename" className="btn btn-secondary">Save name</SubmitButton>
          {sure ? (
            <SubmitButton name="intent" value="remove" className="btn btn-danger" onBlur={() => setSure(false)}>
              Confirm remove
            </SubmitButton>
          ) : (
            <button type="button" className="btn text-rose-700 hover:bg-rose-50" onClick={() => setSure(true)}>
              Remove
            </button>
          )}
        </span>
      </form>
      <FormError state={state} />
    </li>
  );
}

export function UserRow({ user, units }: { user: Profile; units: Unit[] }) {
  const [state, action] = useActionState<FormState, FormData>(updateUser, {});
  return (
    <li className="py-3">
      <form action={action} className="grid items-center gap-2.5 md:grid-cols-[1fr_13rem_20rem_auto]">
        <input type="hidden" name="id" value={user.id} />
        <div className="min-w-0">
          <div className="truncate font-medium">{user.full_name ?? "—"}</div>
          <div className="truncate text-sm text-slate-600">{user.email}</div>
        </div>
        <select className="input" name="role" key={`r-${user.role}`} defaultValue={user.role} aria-label="Role">
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
            <option key={r} value={r}>{ROLE_LABEL[r]}</option>
          ))}
        </select>
        <select className="input" name="department_id" key={`d-${user.department_id}`}
          defaultValue={user.department_id ?? ""} aria-label="Department">
          <option value="">No department</option>
          <UnitOptions units={units} />
        </select>
        <SubmitButton className="btn btn-secondary">Save</SubmitButton>
      </form>
      <FormError state={state} />
    </li>
  );
}
