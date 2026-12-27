import type { Org, Priority } from "./planning";

export type Role = "hod" | "dean" | "vice_chancellor" | "chancellor" | "hr" | "admin";

export type PlanStatus =
  | "draft"
  | "pending_hod"
  | "pending_dean"
  | "pending_vc"
  | "pending_chancellor"
  | "pending_hr"
  | "approved"
  | "rejected"
  | "returned";

export type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: Role;
  department_id: string | null;
  departments?: { name: string } | null;
};

export type Position = {
  position_title: string;
  requested_count: number;
  current_manpower: number;
  current_workload: string;
  expected_workload: string;
  justification: string;
  unit_cost: number;
  priority: Priority;
};

export type Item = {
  category: string;
  item: string;
  details: string;
  quantity: number;
  unit_cost: number;
  priority: Priority;
  justification: string;
};

export type Unit = { id: string; name: string; org: Org; parent_id: string | null };

export const ROLE_LABEL: Record<Role, string> = {
  hod: "Head of Department",
  dean: "Dean",
  vice_chancellor: "Vice Chancellor",
  chancellor: "Chancellor",
  hr: "HR",
  admin: "Administrator",
};

export const STATUS_LABEL: Record<PlanStatus, string> = {
  draft: "Draft",
  pending_hod: "Awaiting Head of Department",
  pending_dean: "Awaiting Dean",
  pending_vc: "Awaiting Vice Chancellor",
  pending_chancellor: "Awaiting Chancellor",
  pending_hr: "Awaiting HR",
  approved: "Approved",
  rejected: "Rejected",
  returned: "Returned for revision",
};

export const STATUS_STYLE: Record<PlanStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  pending_hod: "bg-amber-100 text-amber-800",
  pending_dean: "bg-amber-100 text-amber-800",
  pending_vc: "bg-amber-100 text-amber-800",
  pending_chancellor: "bg-amber-100 text-amber-800",
  pending_hr: "bg-sky-100 text-sky-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
  returned: "bg-orange-100 text-orange-800",
};

export type Level = "hod" | "dean" | "vice_chancellor" | "chancellor" | "hr";

// Approval levels in ascending order. HR gives the final approval.
export const LEVELS: { value: Level; label: string }[] = [
  { value: "hod", label: "Head of Department" },
  { value: "dean", label: "Dean" },
  { value: "vice_chancellor", label: "Vice Chancellor" },
  { value: "chancellor", label: "Chancellor" },
  { value: "hr", label: "HR (final approval)" },
];

export const LEVEL_LABEL: Record<Level, string> = {
  hod: "Head of Department",
  dean: "Dean",
  vice_chancellor: "Vice Chancellor",
  chancellor: "Chancellor",
  hr: "HR",
};

export const STATUS_LEVEL: Partial<Record<PlanStatus, Level>> = {
  pending_hod: "hod",
  pending_dean: "dean",
  pending_vc: "vice_chancellor",
  pending_chancellor: "chancellor",
  pending_hr: "hr",
};
