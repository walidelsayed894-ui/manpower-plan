import { ORGS } from "@/lib/planning";
import type { Unit } from "@/lib/types";

// <option>s for units already in display order, grouped by organization.
export function UnitOptions({ units }: { units: Unit[] }) {
  const listed = new Set(units.map((u) => u.id));
  return ORGS.map((o) => {
    const list = units.filter((u) => u.org === o.id);
    return list.length ? (
      <optgroup key={o.id} label={o.id}>
        {list.map((u) => (
          <option key={u.id} value={u.id}>
            {u.parent_id && listed.has(u.parent_id) ? `\u00a0\u00a0\u00a0↳ ${u.name}` : u.name}
          </option>
        ))}
      </optgroup>
    ) : null;
  });
}
