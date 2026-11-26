import { redirect } from "next/navigation";
import { DepartmentForm, UserRow } from "@/components/AdminForms";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export default async function AdminPage() {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect("/");

  const supabase = await createClient();
  const [{ data: departments }, { data: users }] = await Promise.all([
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name, email, role, department_id").order("created_at"),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Administration</h1>

      <section className="card space-y-3">
        <h2 className="font-medium">Departments</h2>
        {departments?.length ? (
          <ul className="flex flex-wrap gap-2">
            {departments.map((d) => (
              <li key={d.id} className="rounded-full bg-slate-100 px-3 py-1 text-sm">{d.name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No departments yet. Add the first one below.</p>
        )}
        <div className="max-w-md">
          <DepartmentForm />
        </div>
      </section>

      <section className="card">
        <h2 className="font-medium">Users</h2>
        <p className="mb-2 text-sm text-slate-500">
          People sign up themselves, then you set their role here. Heads of Department also need a department.
        </p>
        <ul className="divide-y divide-slate-100">
          {(users as Profile[] | null)?.map((u) => (
            <UserRow key={u.id} user={u} departments={departments ?? []} />
          ))}
        </ul>
      </section>
    </div>
  );
}
