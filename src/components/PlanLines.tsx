import { PRIORITY_STYLE, STAFFING, aed, num, type Priority } from "@/lib/planning";
import type { Item, Position } from "@/lib/types";

// Every line of a plan, staff posts first, with its cost.
export function PlanLines({ plan }: { plan: { plan_positions: Position[]; plan_items: Item[] } }) {
  const lines = [
    ...plan.plan_positions.map((p) => ({
      name: p.position_title, details: "", category: STAFFING, quantity: p.requested_count,
      unit_cost: p.unit_cost, priority: p.priority,
    })),
    ...plan.plan_items.map((i) => ({ ...i, name: i.item })),
  ];
  return (
    <div className="overflow-x-auto">
      <table className="data min-w-2xl">
        <thead>
          <tr>
            <th>Item</th>
            <th>Category</th>
            <th className="n">Qty</th>
            <th className="n">Unit cost</th>
            <th className="n">Total</th>
            <th>Priority</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <b>{l.name}</b>
                {l.details && <div className="text-sm text-slate-600">{l.details}</div>}
              </td>
              <td>{l.category}</td>
              <td className="n">{num(l.quantity)}</td>
              <td className="n">{l.unit_cost ? aed(l.unit_cost) : "Not entered"}</td>
              <td className="n font-bold">{l.unit_cost ? aed(l.quantity * l.unit_cost) : "–"}</td>
              <td className={PRIORITY_STYLE[l.priority as Priority]}>{l.priority}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
