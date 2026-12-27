import Link from "next/link";
import { copyFromYear } from "@/app/(app)/actions";
import { getProfile } from "@/lib/auth";
import { YEARS, aed, aedShort, sumPlans, unitState } from "@/lib/planning";
import { fetchPlans } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import type { Unit } from "@/lib/types";
import { getSelection } from "@/lib/units";
import { NoUnits } from "./NoUnits";
import { OrgTheme } from "./OrgTheme";
import { ParamSelect } from "./ParamSelect";
import { PlanLines } from "./PlanLines";
import { RememberSelection } from "./RememberSelection";
import { StatusBadge } from "./StatusBadge";
import { SubmitButton } from "./SubmitButton";
import { UnitStateLabel } from "./UnitStateLabel";

// The Department and Sub-department tabs: choose a unit, see its plan for the year.
export async function UnitView({
  level,
  params,
}: {
  level: "department" | "sub-department";
  params: { year?: string; org?: string; unit?: string; notice?: string; error?: string };
}) {
  const [profile, { units, year, org, orgs, unit: chosen }] = await Promise.all([
    getProfile(),
    getSelection(params),
  ]);
  if (!orgs.length) return <NoUnits profile={profile} />;

  const isSub = level === "sub-department";
  const departments = units
    .departments(org)
    .filter((d) => units.isVisible(d.id) || units.subs(d.id).some((s) => units.isVisible(s.id)));
  const department =
    (chosen && (units.parent(chosen) ?? chosen)) ??
    (isSub ? departments.find((d) => units.subs(d.id).some((s) => units.isVisible(s.id))) : undefined) ??
    departments[0];
  const subs = units.subs(department.id).filter((s) => units.isVisible(s.id));

  let unit: Unit | undefined;
  if (isSub) unit = subs.find((s) => s.id === chosen?.id) ?? subs[0];
  else if (units.isVisible(department.id)) unit = department;

  const plans = unit ? await fetchPlans({ department: unit.id }) : [];
  const active = plans.filter((p) => p.status !== "rejected");

  const picker = (
    <div
      className={`grid items-end gap-3.5 border-b border-brand-line pb-6 sm:grid-cols-2 ${
        isSub ? "lg:grid-cols-[230px_150px_1fr_1fr]" : "lg:grid-cols-[230px_150px_1fr]"
      }`}
    >
      <ParamSelect
        name="year"
        label="Calendar year"
        value={String(year)}
        options={YEARS.map((y) => {
          const list = active.filter((p) => p.plan_year === y);
          return { value: String(y), label: list.length ? `${y} · ${aedShort(sumPlans(list))}` : String(y) };
        })}
      />
      <ParamSelect
        name="org"
        label="Organization"
        value={org}
        clears={["unit"]}
        options={orgs.map((o) => ({ value: o.id, label: o.id }))}
      />
      <ParamSelect
        name="unit"
        label="Department"
        value={department.id}
        options={departments.map((d) => ({ value: d.id, label: d.name }))}
      />
      {isSub && (
        <ParamSelect
          name="unit"
          label="Sub-department"
          value={unit?.id ?? ""}
          options={subs.map((s) => ({ value: s.id, label: s.name }))}
          empty="No sub-departments"
        />
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <OrgTheme org={org} />
      <RememberSelection year={year} org={org} unit={(unit ?? department).id} />
      {picker}
      {params.error && <p className="rounded-lg bg-rose-50 p-3 text-rose-700">{params.error}</p>}
      {params.notice && <p className="rounded-lg bg-emerald-50 p-3 text-emerald-800">{params.notice}</p>}
      {unit ? (
        <UnitPanel unit={unit} />
      ) : (
        <p className="empty">
          {isSub ? (
            <>
              {department.name} has no sub-departments. Plan for it in the{" "}
              <Link href={`/department?unit=${department.id}`} className="text-brand underline">Department</Link> tab.
            </>
          ) : (
            <>
              You plan at sub-department level in {department.name}. Use the{" "}
              <Link href={`/sub-department?unit=${department.id}`} className="text-brand underline">Sub-department</Link> tab.
            </>
          )}
        </p>
      )}
    </div>
  );

  async function UnitPanel({ unit }: { unit: Unit }) {
    const supabase = await createClient();
    const { data: heads } = await supabase
      .from("profiles")
      .select("full_name, email, department_id")
      .eq("role", "hod")
      .in("department_id", [unit.id, unit.parent_id].filter((id): id is string => !!id));
    const own = heads?.filter((h) => h.department_id === unit.id) ?? [];
    const names = (own.length ? own : (heads ?? [])).map((h) => h.full_name ?? h.email).join(", ");

    const parent = units.parent(unit);
    const ofYear = plans.filter((p) => p.plan_year === year);
    const children = parent ? [] : units.subs(unit.id);
    const childPlans = children.length
      ? (await fetchPlans({ from: year, to: year })).filter(
          (p) => p.status !== "rejected" && children.some((c) => c.id === p.department_id),
        )
      : [];
    const canPlan = units.canPlan(unit.id);
    const previous = active.find((p) => p.plan_year === year - 1);
    const yearTotal = sumPlans(ofYear.filter((p) => p.status !== "rejected"));

    return (
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-600">
              {unit.org}
              {parent && ` › ${parent.name}`}
            </p>
            <h1 className="text-3xl font-bold sm:text-4xl">{unit.name}</h1>
            <p className="text-slate-600">Head of department: {names || "not linked yet"}</p>
          </div>
          <div className="text-sm text-slate-600">
            Total, all years
            <div className="text-2xl font-bold text-slate-900">{aed(sumPlans(active))}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto flex flex-wrap items-center gap-3 text-2xl font-bold">
            {year} plan <span className="font-normal"><UnitStateLabel state={unitState(ofYear)} /></span>
          </h2>
          {canPlan && (
            <Link href={`/plans/new?unit=${unit.id}&year=${year}`} className="btn btn-primary">
              {ofYear.length ? "Add another plan" : `Start ${year} plan`}
            </Link>
          )}
          {canPlan && previous && !ofYear.some((p) => p.status !== "rejected") && (
            <form action={copyFromYear}>
              <input type="hidden" name="id" value={previous.id} />
              <input type="hidden" name="year" value={year} />
              <input type="hidden" name="back" value={`/${level}?year=${year}&unit=${unit.id}`} />
              <SubmitButton className="btn btn-secondary">Copy from {year - 1}</SubmitButton>
            </form>
          )}
        </div>

        {ofYear.length ? (
          ofYear.map((plan) => (
            <article key={plan.id} className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-lg font-bold">
                  <Link href={`/plans/${plan.id}`} className="text-brand hover:underline">{plan.title}</Link>
                </h3>
                <StatusBadge status={plan.status} />
                <Link href={`/plans/${plan.id}`} className="btn btn-secondary ml-auto">Open plan</Link>
              </div>
              <PlanLines plan={plan} />
            </article>
          ))
        ) : (
          <p className="empty">
            {canPlan ? `Nothing requested for ${year} yet.` : `Nothing submitted for ${year} yet.`}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-x-7 gap-y-1">
          {children.length > 0 && (
            <span>
              With {children.length} sub-department{children.length === 1 ? "" : "s"}, {year}:{" "}
              <b>{aed(yearTotal + sumPlans(childPlans))}</b>
            </span>
          )}
          <span>
            {unit.name}, {year}: <b className="text-xl">{aed(yearTotal)}</b>
          </span>
        </div>
      </section>
    );
  }
}
