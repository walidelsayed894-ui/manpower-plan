import { NoUnits } from "@/components/NoUnits";
import { OrgTheme } from "@/components/OrgTheme";
import { ParamSelect } from "@/components/ParamSelect";
import { UnitStateLabel } from "@/components/UnitStateLabel";
import { getProfile } from "@/lib/auth";
import {
  ITEM_CATEGORIES, ORGS, STAFFING, YEARS, aed, aedShort, num, planLines, staffTotal, sumPlans, unitState,
} from "@/lib/planning";
import { REPORT_STATUSES, getReport, type ReportParams } from "@/lib/report";
import { getSelection } from "@/lib/units";

function Bars({ rows, dark }: { rows: [string, number][]; dark?: boolean }) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <div className="grid grid-cols-[minmax(5rem,11rem)_1fr_auto] items-center gap-x-3 gap-y-1.5">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <span>{label}</span>
          <div className="h-5.5 overflow-hidden rounded-md bg-brand-soft" aria-hidden>
            <div
              className={`h-full rounded-md ${dark ? "bg-brand-dark" : "bg-brand"}`}
              style={{ width: `${(value / max) * 100}%` }}
            />
          </div>
          <span className="text-right font-medium whitespace-nowrap tabular-nums">{aedShort(value)}</span>
        </div>
      ))}
    </div>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<ReportParams> }) {
  const params = await searchParams;
  const [profile, selection, report] = await Promise.all([
    getProfile(),
    getSelection({}),
    getReport(params),
  ]);
  const { units, shown, from, to, status, org, years, inScope, plans } = report;
  if (!units.visible.length) return <NoUnits profile={profile} />;

  const total = sumPlans(plans);
  const approved = sumPlans(plans.filter((p) => p.status === "approved"));
  const posts = plans.reduce(
    (sum, p) => sum + p.plan_positions.reduce((n, x) => n + x.requested_count, 0), 0);
  const uncosted = plans.reduce(
    (sum, p) => sum + [...p.plan_positions, ...p.plan_items].filter((x) => !x.unit_cost).length, 0);
  const submitted = shown.filter((u) =>
    inScope.some((p) => p.department_id === u.id && p.plan_year === from &&
      p.status !== "draft" && p.status !== "returned"),
  ).length;

  const byYear = years.map((y): [string, number] => [String(y), sumPlans(plans.filter((p) => p.plan_year === y))]);
  const byCategory = [
    [STAFFING, plans.reduce((sum, p) => sum + staffTotal(p), 0)] as [string, number],
    ...ITEM_CATEGORIES.map((c): [string, number] => [
      c,
      plans.reduce((sum, p) => sum + p.plan_items
        .filter((x) => x.category === c)
        .reduce((n, x) => n + x.quantity * x.unit_cost, 0), 0),
    ]),
  ].filter(([, v]) => v).sort((a, b) => b[1] - a[1]);

  const orgs = ORGS.filter((o) => shown.some((u) => u.org === o.id));
  const yearOptions = YEARS.map((y) => ({ value: String(y), label: String(y) }));
  const csv = new URLSearchParams({ org, status, from: String(from), to: String(to) });
  const cell = (list: typeof plans, y: number) => {
    const v = sumPlans(list.filter((p) => p.plan_year === y));
    return <td key={y} className="n">{v ? aedShort(v) : "–"}</td>;
  };

  return (
    <div className="space-y-8">
      <OrgTheme org={org === "all" ? selection.org : org} />
      <h1 className="text-3xl font-bold sm:text-4xl">
        {total
          ? `${aedShort(total)} requested ${from === to ? `for ${from}` : `from ${from} to ${to}`}`
          : "No costed requests match these filters"}
      </h1>

      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_8rem_8rem_auto]">
        <ParamSelect name="org" label="Organization" value={org} options={[
          { value: "all", label: "AKH and AKUHS" }, ...ORGS.map((o) => ({ value: o.id, label: `${o.id} only` })),
        ]} />
        <ParamSelect name="status" label="Status" value={status} options={REPORT_STATUSES} />
        <ParamSelect name="from" label="From" value={String(from)} options={yearOptions} />
        <ParamSelect name="to" label="To" value={String(to)} options={yearOptions.filter((o) => Number(o.value) >= from)} />
        <a href={`/reports/csv?${csv}`} className="btn btn-primary" download>Download CSV</a>
      </div>

      <div className="grid overflow-hidden rounded-2xl sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Requested", aed(total), uncosted ? `${num(uncosted)} line${uncosted === 1 ? "" : "s"} without a cost` : ""],
          ["Approved so far", aed(approved), total ? `${Math.round((approved / total) * 100)}% of requested` : ""],
          ["Lines", num(plans.reduce((sum, p) => sum + planLines(p), 0)), `${num(posts)} staff posts`],
          [`Units with a ${from} plan`, `${submitted} of ${shown.length}`, "submitted or decided"],
        ].map(([label, value, note], i) => (
          <div key={label} className={`px-5 py-4.5 ${["bg-brand text-white", "bg-brand-pale"][i] ?? "bg-brand-soft"}`}>
            {label}
            <b className="block text-3xl leading-tight">{value}</b>
            {note}
          </div>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-2xl font-bold">By year</h2>
          <Bars rows={byYear} />
        </section>
        <section>
          <h2 className="mb-3 text-2xl font-bold">By category</h2>
          {byCategory.length ? <Bars rows={byCategory} dark /> : <p className="text-slate-600">No costs entered yet.</p>}
        </section>
      </div>

      <section>
        <h2 className="mb-2 text-2xl font-bold">By department, including sub-departments</h2>
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Department</th>
                {years.map((y) => <th key={y} className="n">{y}</th>)}
                <th className="n">Total</th>
              </tr>
            </thead>
            {orgs.map((o) => {
              const ofOrg = plans.filter((p) => units.get(p.department_id)?.org === o.id);
              const rows = units.departments(o.id).filter((d) =>
                shown.some((u) => u.id === d.id || u.parent_id === d.id));
              return (
                <tbody key={o.id}>
                  <tr className="org-row">
                    <td>{o.id}</td>
                    {years.map((y) => cell(ofOrg, y))}
                    <td className="n">{aedShort(sumPlans(ofOrg))}</td>
                  </tr>
                  {rows.map((d) => {
                    const list = ofOrg.filter((p) =>
                      p.department_id === d.id || units.get(p.department_id)?.parent_id === d.id);
                    return (
                      <tr key={d.id}>
                        <td>{d.name}</td>
                        {years.map((y) => cell(list, y))}
                        <td className="n font-bold">{aedShort(sumPlans(list))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold">Submission tracker</h2>
        <p className="mb-2 text-slate-600">
          Where each department and sub-department stands, whatever the status filter.
          {(profile.role === "admin" || profile.role === "hr") &&
            " Other people's drafts show once they are submitted."}
        </p>
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Department / sub-department</th>
                {years.map((y) => <th key={y}>{y}</th>)}
              </tr>
            </thead>
            {orgs.map((o) => (
              <tbody key={o.id}>
                <tr className="org-row"><td colSpan={years.length + 1}>{o.id}</td></tr>
                {shown.filter((u) => u.org === o.id).map((u) => (
                  <tr key={u.id}>
                    <td className={u.parent_id ? "pl-7!" : ""}>{u.parent_id && "↳ "}{u.name}</td>
                    {years.map((y) => (
                      <td key={y}>
                        <UnitStateLabel
                          state={unitState(inScope.filter((p) => p.department_id === u.id && p.plan_year === y))}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>
    </div>
  );
}
