import Link from "next/link";
import { NoUnits } from "@/components/NoUnits";
import { OrgTheme } from "@/components/OrgTheme";
import { ParamSelect } from "@/components/ParamSelect";
import { PlanTable } from "@/components/PlanTable";
import { RememberSelection } from "@/components/RememberSelection";
import { UnitStateLabel } from "@/components/UnitStateLabel";
import { getProfile } from "@/lib/auth";
import { ORGS, YEARS, aed, aedShort, num, planLines, sumPlans, unitState } from "@/lib/planning";
import { fetchPlans } from "@/lib/plans";
import { getSelection } from "@/lib/units";

export default async function CalendarYearPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const [profile, { units, year, org, unit }, plans] = await Promise.all([
    getProfile(),
    getSelection(await searchParams),
    fetchPlans(),
  ]);

  const waiting = plans.filter(
    (p) => p.status.startsWith("pending_") && !!profile.email && p.approver_email === profile.email,
  );
  const inScope = plans.filter((p) => units.isVisible(p.department_id));
  const active = inScope.filter((p) => p.status !== "rejected");
  const ofYear = active.filter((p) => p.plan_year === year);

  return (
    <div className="space-y-6">
      <OrgTheme org={org} />
      <RememberSelection year={year} org={org} unit={unit?.id} />

      {waiting.length > 0 && (
        <section className="rounded-2xl bg-brand-pale p-5">
          <h2 className="mb-2 text-xl font-bold">Awaiting your approval ({waiting.length})</h2>
          <div className="rounded-lg bg-white px-3">
            <PlanTable plans={waiting} units={units} />
          </div>
        </section>
      )}

      <div className="max-w-80">
        <ParamSelect
          name="year"
          label="Calendar year"
          value={String(year)}
          options={YEARS.map((y) => {
            const list = active.filter((p) => p.plan_year === y);
            return {
              value: String(y),
              label: list.length
                ? `${y} · ${list.length} plan${list.length === 1 ? "" : "s"} · ${aedShort(sumPlans(list))}`
                : String(y),
            };
          })}
        />
      </div>

      {!units.visible.length ? (
        <NoUnits profile={profile} />
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold sm:text-4xl">{year} plan</h1>
              <p className="text-slate-600">
                {num(units.visible.length)} departments and sub-departments · {num(ofYear.length)}{" "}
                {ofYear.length === 1 ? "plan" : "plans"}
              </p>
            </div>
            <div className="text-sm text-slate-600">
              Total, {year}
              <div className="text-2xl font-bold text-slate-900">{aed(sumPlans(ofYear))}</div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Department / sub-department</th>
                  <th className="n">Lines</th>
                  <th className="n">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              {ORGS.map((o) => {
                const list = units.visible.filter((u) => u.org === o.id);
                if (!list.length) return null;
                const ids = new Set(list.map((u) => u.id));
                return (
                  <tbody key={o.id}>
                    <tr className="org-row">
                      <td colSpan={2}>{o.id}</td>
                      <td className="n">{aed(sumPlans(ofYear.filter((p) => ids.has(p.department_id))))}</td>
                      <td />
                    </tr>
                    {list.map((u) => {
                      const mine = ofYear.filter((p) => p.department_id === u.id);
                      const page = u.parent_id ? "sub-department" : "department";
                      return (
                        <tr key={u.id} className="hover:bg-brand-soft">
                          <td className={u.parent_id ? "pl-7!" : "font-bold"}>
                            <Link
                              href={`/${page}?year=${year}&unit=${u.id}`}
                              className="block hover:text-brand hover:underline"
                            >
                              {u.parent_id && <span className="text-slate-500">↳ </span>}
                              {u.name}
                            </Link>
                          </td>
                          <td className="n">{mine.reduce((sum, p) => sum + planLines(p), 0)}</td>
                          <td className="n">{mine.length ? aed(sumPlans(mine)) : "–"}</td>
                          <td>
                            <UnitStateLabel
                              state={unitState(
                                inScope.filter((p) => p.department_id === u.id && p.plan_year === year),
                              )}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            </table>
          </div>
          <p className="text-sm text-slate-600">
            Select a department or sub-department to open its {year} plan. Rejected plans are not in the
            totals.
            {(profile.role === "admin" || profile.role === "hr") &&
              " Other people's drafts show here once they are submitted."}
          </p>
        </section>
      )}
    </div>
  );
}
