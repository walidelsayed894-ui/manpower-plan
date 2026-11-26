"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { savePlan, type FormState } from "@/app/(app)/actions";
import type { Position } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";

type Row = {
  key: number;
  position_title: string;
  requested_count: string;
  current_manpower: string;
  current_workload: string;
  expected_workload: string;
  justification: string;
};

const blank = (key: number): Row => ({
  key,
  position_title: "",
  requested_count: "1",
  current_manpower: "0",
  current_workload: "",
  expected_workload: "",
  justification: "",
});

export function PlanForm({
  plan,
  positions,
}: {
  plan?: { id: string; title: string; plan_year: number; summary: string | null };
  positions?: Position[];
}) {
  const [state, action] = useActionState<FormState, FormData>(savePlan, {});
  const [rows, setRows] = useState<Row[]>(
    positions?.length
      ? positions.map((p, i) => ({
          ...p,
          key: i,
          requested_count: String(p.requested_count),
          current_manpower: String(p.current_manpower),
        }))
      : [blank(0)],
  );
  const [nextKey, setNextKey] = useState(rows.length);

  const update = (key: number, field: keyof Row, value: string) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  const payload: Position[] = rows.map((r) => ({
    position_title: r.position_title.trim(),
    requested_count: Number(r.requested_count),
    current_manpower: Number(r.current_manpower),
    current_workload: r.current_workload.trim(),
    expected_workload: r.expected_workload.trim(),
    justification: r.justification.trim(),
  }));

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="id" value={plan?.id ?? ""} />
      <input type="hidden" name="positions" value={JSON.stringify(payload)} />

      <section className="card grid gap-4 sm:grid-cols-[1fr_8rem]">
        <div>
          <label className="label" htmlFor="title">Plan title</label>
          <input
            className="input"
            id="title"
            name="title"
            required
            defaultValue={plan?.title}
            placeholder="e.g. Manpower plan 2027 – Department of Nursing"
          />
        </div>
        <div>
          <label className="label" htmlFor="plan_year">Year</label>
          <input
            className="input"
            id="plan_year"
            name="plan_year"
            type="number"
            min={2000}
            max={2100}
            required
            defaultValue={plan?.plan_year ?? new Date().getFullYear() + 1}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="summary">Overall summary (optional)</label>
          <textarea className="input" id="summary" name="summary" rows={2} defaultValue={plan?.summary ?? ""} />
        </div>
      </section>

      {rows.map((row, index) => (
        <section key={row.key} className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Position {index + 1}</h2>
            {rows.length > 1 && (
              <button
                type="button"
                className="text-sm font-medium text-rose-600 hover:underline"
                onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
              >
                Remove
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_9rem_9rem]">
            <div>
              <label className="label">Position needed</label>
              <input
                className="input"
                required
                value={row.position_title}
                onChange={(e) => update(row.key, "position_title", e.target.value)}
                placeholder="e.g. Assistant Professor"
              />
            </div>
            <div>
              <label className="label">Number requested</label>
              <input
                className="input"
                type="number"
                min={1}
                required
                value={row.requested_count}
                onChange={(e) => update(row.key, "requested_count", e.target.value)}
              />
            </div>
            <div>
              <label className="label">Current manpower</label>
              <input
                className="input"
                type="number"
                min={0}
                required
                value={row.current_manpower}
                onChange={(e) => update(row.key, "current_manpower", e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Workload of current manpower</label>
              <textarea
                className="input"
                rows={3}
                required
                value={row.current_workload}
                onChange={(e) => update(row.key, "current_workload", e.target.value)}
                placeholder="Teaching hours, clinics, admin duties… carried by existing staff"
              />
            </div>
            <div>
              <label className="label">Expected workload of the requested position</label>
              <textarea
                className="input"
                rows={3}
                required
                value={row.expected_workload}
                onChange={(e) => update(row.key, "expected_workload", e.target.value)}
                placeholder="What the new position will take on"
              />
            </div>
          </div>

          <div>
            <label className="label">Justification</label>
            <textarea
              className="input"
              rows={3}
              required
              value={row.justification}
              onChange={(e) => update(row.key, "justification", e.target.value)}
              placeholder="Why this position is needed"
            />
          </div>
        </section>
      ))}

      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => {
          setRows((rs) => [...rs, blank(nextKey)]);
          setNextKey((k) => k + 1);
        }}
      >
        + Add another position
      </button>

      {state.error && <p className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">{state.error}</p>}

      <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-4">
        <SubmitButton name="intent" value="submit">Save and submit for approval</SubmitButton>
        <SubmitButton name="intent" value="save" className="btn btn-secondary">Save draft</SubmitButton>
        <Link href={plan ? `/plans/${plan.id}` : "/"} className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
