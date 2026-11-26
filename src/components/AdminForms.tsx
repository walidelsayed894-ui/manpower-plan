"use client";

import { useActionState } from "react";
import { addDepartment, updateUser, type FormState } from "@/app/(app)/actions";
import { ROLE_LABEL, type Profile, type Role } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";

export function DepartmentForm() {
  const [state, action] = useActionState<FormState, FormData>(addDepartment, {});
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input className="input" name="name" placeholder="New department name" required />
        <SubmitButton>Add</SubmitButton>
      </div>
      {state.error && <p className="text-sm text-rose-700">{state.error}</p>}
    </form>
  );
}

export function UserRow({
  user,
  departments,
}: {
  user: Profile;
  departments: { id: string; name: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(updateUser, {});
  return (
    <li className="py-3">
      <form action={action} className="grid items-center gap-2 sm:grid-cols-[1fr_11rem_12rem_auto]">
        <input type="hidden" name="id" value={user.id} />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{user.full_name ?? "—"}</div>
          <div className="truncate text-xs text-slate-500">{user.email}</div>
        </div>
        <select className="input" name="role" defaultValue={user.role} aria-label="Role">
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
            <option key={r} value={r}>{ROLE_LABEL[r]}</option>
          ))}
        </select>
        <select className="input" name="department_id" defaultValue={user.department_id ?? ""} aria-label="Department">
          <option value="">No department</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <SubmitButton className="btn btn-secondary">Save</SubmitButton>
      </form>
      {state.error && <p className="mt-1 text-sm text-rose-700">{state.error}</p>}
    </li>
  );
}
