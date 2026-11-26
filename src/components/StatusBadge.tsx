import { STATUS_LABEL, STATUS_STYLE, type PlanStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: PlanStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
