export type Role = "hod" | "dean" | "vice_chancellor" | "chancellor" | "hr" | "admin";

export type PlanStatus =
  | "draft"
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
};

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
  pending_dean: "bg-amber-100 text-amber-800",
  pending_vc: "bg-amber-100 text-amber-800",
  pending_chancellor: "bg-amber-100 text-amber-800",
  pending_hr: "bg-sky-100 text-sky-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
  returned: "bg-orange-100 text-orange-800",
};

// The plan status each approver role acts on.
export const ROLE_STAGE: Partial<Record<Role, PlanStatus>> = {
  dean: "pending_dean",
  vice_chancellor: "pending_vc",
  chancellor: "pending_chancellor",
  hr: "pending_hr",
};

export const STAGES: { status: PlanStatus; label: string }[] = [
  { status: "pending_dean", label: "Dean" },
  { status: "pending_vc", label: "Vice Chancellor" },
  { status: "pending_chancellor", label: "Chancellor" },
  { status: "pending_hr", label: "HR" },
];
