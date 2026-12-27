import { redirect } from "next/navigation";
import { AddUnitForm, UnitRow, UserRow } from "@/components/AdminForms";
import { OrgTheme } from "@/components/OrgTheme";
import { ParamSelect } from "@/components/ParamSelect";
import { getProfile } from "@/lib/auth";
import { ORGS } from "@/lib/planning";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { getSelection } from "@/lib/units";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect("/");

  const supabase = await createClient();
  const params = await searchParams;
  const [selection, { data }] = await Promise.all([
    getSelection(params),
    supabase.from("profiles").select("id, full_name, email, role, department_id").order("created_at"),
  ]);
  const { units } = selection;
  // Unlike the planning tabs, an organization without departments can be chosen here.
  const org = ORGS.find((o) => o.id === params.org)?.id ?? selection.org;
  const users = (data ?? []) as Profile[];

  return (
    <div className="space-y-9">
      <OrgTheme org={org} />
      <h1 className="text-3xl font-bold sm:text-4xl">Admin</h1>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Departments</h2>
        <div className="space-y-4 rounded-2xl border border-brand-line bg-brand-soft p-5">
          <div className="max-w-60">
            <ParamSelect name="org" label="1. Organization" value={org}
              options={ORGS.map((o) => ({ value: o.id, label: o.id }))} />
          </div>
          {/* The key gives a fresh form once something has been added. */}
          <AddUnitForm key={`${org}-${units.all.length}`} org={org} departments={units.departments(org)} />
        </div>
        <div className="overflow-hidden rounded-2xl border border-brand-line">
          <h3 className="bg-brand px-4 py-3 text-xl font-bold text-white">{org} departments</h3>
          <ul className="divide-y divide-brand-line">
            {units.inOrder(units.departments(org).flatMap((d) => [d, ...units.subs(d.id)])).map((u) => (
              <UnitRow
                key={u.id}
                unit={u}
                heads={users.filter((p) => p.role === "hod" && p.department_id === u.id)
                  .map((p) => p.full_name ?? p.email).join(", ")}
              />
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold">People</h2>
        <p className="mb-2 max-w-3xl text-slate-600">
          People create their own account, then you set their role and department here. A Head of
          Department linked to a department also plans for its sub-departments; one linked to a
          sub-department sees only that one.
        </p>
        <ul className="divide-y divide-brand-line">
          {users.map((u) => <UserRow key={u.id} user={u} units={units.inOrder(units.all)} />)}
        </ul>
      </section>
    </div>
  );
}
