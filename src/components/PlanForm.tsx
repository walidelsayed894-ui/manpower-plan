"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { savePlan, type FormState } from "@/app/(app)/actions";
import { keepOnSubmit } from "@/lib/keepOnSubmit";
import { ITEM_CATEGORIES, PRIORITIES, YEARS, aed, type Priority } from "@/lib/planning";
import type { Item, Position, Unit } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";
import { UnitOptions } from "./UnitOptions";

// Number fields are kept as text while they are being typed.
type PositionRow = Omit<Position, "requested_count" | "current_manpower" | "unit_cost"> & {
  key: number;
  requested_count: string;
  current_manpower: string;
  unit_cost: string;
};
type ItemRow = Omit<Item, "quantity" | "unit_cost"> & { key: number; quantity: string; unit_cost: string };

const blankPosition = (key: number): PositionRow => ({
  key,
  position_title: "",
  requested_count: "1",
  current_manpower: "0",
  current_workload: "",
  expected_workload: "",
  justification: "",
  unit_cost: "",
  priority: "Important",
});
const blankItem = (key: number): ItemRow => ({
  key,
  category: ITEM_CATEGORIES[0],
  item: "",
  details: "",
  quantity: "1",
  unit_cost: "",
  priority: "Important",
  justification: "",
});
const costText = (n: number) => (n ? String(n) : "");

function useRows<T extends { key: number }>(initial: T[], blank: (key: number) => T) {
  const [rows, setRows] = useState(initial);
  const [nextKey, setNextKey] = useState(initial.length);
  return {
    rows,
    update: (key: number, change: Partial<T>) =>
      setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...change } : r))),
    remove: (key: number) => setRows((rs) => rs.filter((r) => r.key !== key)),
    add: () => {
      setRows((rs) => [...rs, blank(nextKey)]);
      setNextKey((k) => k + 1);
    },
  };
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function PrioritySelect({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <Field label="Priority">
      <select className="input" value={value} onChange={(e) => onChange(e.target.value as Priority)}>
        {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
      </select>
    </Field>
  );
}

function RowHeader({ title, total, onRemove }: { title: string; total: number; onRemove: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4">
      <h3 className="mr-auto text-lg font-bold">{title}</h3>
      <span>Line total: <b>{aed(total)}</b></span>
      <button type="button" className="btn text-rose-700 hover:bg-rose-50" onClick={onRemove}>Remove</button>
    </div>
  );
}

export function PlanForm({
  units,
  unitId,
  year: initialYear,
  plan,
  positions,
  items,
}: {
  units: Unit[];
  unitId: string;
  year: number;
  plan?: { id: string; title: string; summary: string | null };
  positions?: Position[];
  items?: Item[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePlan, {});
  const [unit, setUnit] = useState(unitId);
  const [year, setYear] = useState(initialYear);
  const [title, setTitle] = useState(plan?.title ?? "");

  const posts = useRows<PositionRow>(
    plan
      ? (positions ?? []).map((p, key) => ({
          ...p,
          key,
          requested_count: String(p.requested_count),
          current_manpower: String(p.current_manpower),
          unit_cost: costText(p.unit_cost),
        }))
      : [blankPosition(0)],
    blankPosition,
  );
  const others = useRows<ItemRow>(
    (items ?? []).map((i, key) => ({
      ...i,
      key,
      quantity: String(i.quantity),
      unit_cost: costText(i.unit_cost),
    })),
    blankItem,
  );

  const postTotal = (r: PositionRow) => Number(r.requested_count) * Number(r.unit_cost);
  const itemTotal = (r: ItemRow) => Number(r.quantity) * Number(r.unit_cost);
  const total =
    posts.rows.reduce((sum, r) => sum + postTotal(r), 0) +
    others.rows.reduce((sum, r) => sum + itemTotal(r), 0);

  const positionPayload: Position[] = posts.rows.map((r) => ({
    position_title: r.position_title.trim(),
    requested_count: Number(r.requested_count),
    current_manpower: Number(r.current_manpower),
    current_workload: r.current_workload.trim(),
    expected_workload: r.expected_workload.trim(),
    justification: r.justification.trim(),
    unit_cost: Number(r.unit_cost),
    priority: r.priority,
  }));
  const itemPayload: Item[] = others.rows.map((r) => ({
    category: r.category,
    item: r.item.trim(),
    details: r.details.trim(),
    quantity: Number(r.quantity),
    unit_cost: Number(r.unit_cost),
    priority: r.priority,
    justification: r.justification.trim(),
  }));

  const years = YEARS.includes(initialYear) ? YEARS : [initialYear, ...YEARS];
  const suggested = `${units.find((u) => u.id === unit)?.name ?? "Department"} plan ${year}`;

  return (
    <form onSubmit={keepOnSubmit(action)} className="space-y-7">
      <input type="hidden" name="id" value={plan?.id ?? ""} />
      <input type="hidden" name="positions" value={JSON.stringify(positionPayload)} />
      <input type="hidden" name="items" value={JSON.stringify(itemPayload)} />
      <input type="hidden" name="title" value={title.trim() || suggested} />

      <section className="card grid gap-4 bg-brand-soft! sm:grid-cols-[1fr_9rem]">
        <Field label="Department or sub-department">
          <select className="input" name="department_id" value={unit} onChange={(e) => setUnit(e.target.value)}>
            <UnitOptions units={units} />
          </select>
        </Field>
        <Field label="Calendar year">
          <select className="input" name="plan_year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => <option key={y}>{y}</option>)}
          </select>
        </Field>
        <Field label="Plan title" className="sm:col-span-2">
          <input className="input" value={title} placeholder={suggested} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Overall summary (optional)" className="sm:col-span-2">
          <textarea className="input" name="summary" rows={2} defaultValue={plan?.summary ?? ""} />
        </Field>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Staff posts</h2>
        {posts.rows.map((row, index) => {
          const set = (change: Partial<PositionRow>) => posts.update(row.key, change);
          return (
            <div key={row.key} className="card space-y-4">
              <RowHeader
                title={row.position_title.trim() || `Post ${index + 1}`}
                total={postTotal(row)}
                onRemove={() => posts.remove(row.key)}
              />
              <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_8rem_8rem_11rem_9rem]">
                <Field label="Position needed">
                  <input className="input" required value={row.position_title} placeholder="e.g. Assistant Professor"
                    onChange={(e) => set({ position_title: e.target.value })} />
                </Field>
                <Field label="Number requested">
                  <input className="input" type="number" min={1} required value={row.requested_count}
                    onChange={(e) => set({ requested_count: e.target.value })} />
                </Field>
                <Field label="Current staff">
                  <input className="input" type="number" min={0} required value={row.current_manpower}
                    onChange={(e) => set({ current_manpower: e.target.value })} />
                </Field>
                <Field label="Yearly cost per post (AED)">
                  <input className="input" type="number" min={0} step="0.01" value={row.unit_cost}
                    onChange={(e) => set({ unit_cost: e.target.value })} />
                </Field>
                <PrioritySelect value={row.priority} onChange={(priority) => set({ priority })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Workload of current manpower">
                  <textarea className="input" rows={3} required value={row.current_workload}
                    placeholder="Teaching hours, clinics, admin duties… carried by existing staff"
                    onChange={(e) => set({ current_workload: e.target.value })} />
                </Field>
                <Field label="Expected workload of the requested position">
                  <textarea className="input" rows={3} required value={row.expected_workload}
                    placeholder="What the new position will take on"
                    onChange={(e) => set({ expected_workload: e.target.value })} />
                </Field>
              </div>
              <Field label="Justification">
                <textarea className="input" rows={2} required value={row.justification}
                  placeholder="Why this position is needed"
                  onChange={(e) => set({ justification: e.target.value })} />
              </Field>
            </div>
          );
        })}
        <button type="button" className="btn btn-secondary" onClick={posts.add}>+ Add staff post</button>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Equipment, supplies and other resources</h2>
        {others.rows.map((row, index) => {
          const set = (change: Partial<ItemRow>) => others.update(row.key, change);
          return (
            <div key={row.key} className="card space-y-4">
              <RowHeader
                title={row.item.trim() || `Item ${index + 1}`}
                total={itemTotal(row)}
                onRemove={() => others.remove(row.key)}
              />
              <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[14rem_1fr_7rem_10rem_9rem]">
                <Field label="Category">
                  <select className="input" value={row.category} onChange={(e) => set({ category: e.target.value })}>
                    {ITEM_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Item or resource">
                  <input className="input" required maxLength={140} value={row.item} placeholder="e.g. ICU ventilator, LMS licence"
                    onChange={(e) => set({ item: e.target.value })} />
                </Field>
                <Field label="Quantity">
                  <input className="input" type="number" min={1} required value={row.quantity}
                    onChange={(e) => set({ quantity: e.target.value })} />
                </Field>
                <Field label="Unit cost (AED)">
                  <input className="input" type="number" min={0} step="0.01" required value={row.unit_cost}
                    onChange={(e) => set({ unit_cost: e.target.value })} />
                </Field>
                <PrioritySelect value={row.priority} onChange={(priority) => set({ priority })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Specification / details">
                  <textarea className="input" rows={2} maxLength={1000} value={row.details}
                    onChange={(e) => set({ details: e.target.value })} />
                </Field>
                <Field label="Justification">
                  <textarea className="input" rows={2} maxLength={1500} value={row.justification}
                    placeholder="Link to activity, volume, accreditation or safety"
                    onChange={(e) => set({ justification: e.target.value })} />
                </Field>
              </div>
            </div>
          );
        })}
        <button type="button" className="btn btn-secondary" onClick={others.add}>+ Add item</button>
      </section>

      {state.error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-700">{state.error}</p>}

      <div className="flex flex-wrap items-center gap-3 border-t border-brand-line pt-5">
        <SubmitButton busy={pending}>Save and continue</SubmitButton>
        <Link href={plan ? `/plans/${plan.id}` : "/"} className="btn btn-secondary">Cancel</Link>
        <span className="ml-auto text-lg">Plan total: <b className="text-2xl">{aed(total)}</b></span>
      </div>
    </form>
  );
}
