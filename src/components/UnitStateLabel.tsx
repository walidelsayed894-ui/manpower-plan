import { UNIT_STATE, type UnitState } from "@/lib/planning";

export function UnitStateLabel({ state }: { state: UnitState }) {
  const { label, dot } = UNIT_STATE[state];
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span className={`size-3 rounded-full ${dot}`} aria-hidden />
      {label}
    </span>
  );
}
