import { cookies } from "next/headers";
import { cache } from "react";
import { getProfile } from "./auth";
import { FIRST_YEAR, ORGS, YEARS, isOrg, type Org } from "./planning";
import { createClient } from "./supabase/server";
import type { Profile, Unit } from "./types";

const byName = (a: Unit, b: Unit) => a.name.localeCompare(b.name);

export class Units {
  private byId: Map<string, Unit>;
  // Units this person may look at and plan for.
  readonly visible: Unit[];
  readonly plannable: Unit[];

  constructor(
    readonly all: Unit[],
    profile: Profile,
  ) {
    this.byId = new Map(all.map((u) => [u.id, u]));
    const mine = all.filter(
      (u) =>
        !!profile.department_id &&
        (u.id === profile.department_id || u.parent_id === profile.department_id),
    );
    const everything = profile.role === "admin" || profile.role === "hr";
    this.visible = this.inOrder(everything ? all : mine);
    this.plannable = this.inOrder(
      profile.role === "admin" ? all : profile.role === "hod" ? mine : [],
    );
  }

  get = (id: string | null | undefined) => (id ? this.byId.get(id) : undefined);
  parent = (u: Unit) => this.get(u.parent_id);
  departments = (org: Org) => this.all.filter((u) => u.org === org && !u.parent_id).sort(byName);
  subs = (id: string) => this.all.filter((u) => u.parent_id === id).sort(byName);
  isVisible = (id: string) => this.visible.some((u) => u.id === id);
  canPlan = (id: string) => this.plannable.some((u) => u.id === id);

  // Each organization's departments, every department followed by its sub-departments.
  inOrder(list: Unit[]) {
    const keep = new Set(list.map((u) => u.id));
    return ORGS.flatMap((o) => this.departments(o.id))
      .flatMap((d) => [d, ...this.subs(d.id)])
      .filter((u) => keep.has(u.id));
  }
}

export const getUnits = cache(async () => {
  const profile = await getProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.from("departments").select("id, name, org, parent_id");
  if (error) throw new Error(error.message);
  return new Units(data as Unit[], profile);
});

type Params = { year?: string; org?: string; unit?: string };

// The year, organization and unit last chosen: from the address, else remembered in a cookie.
export async function getSelection(params: Params) {
  const units = await getUnits();
  const [cYear, cOrg, cUnit] = decodeURIComponent(
    (await cookies()).get("mp-selection")?.value ?? "",
  ).split("|");

  const wantedYear = Number(params.year ?? cYear);
  const year = YEARS.includes(wantedYear) ? wantedYear : FIRST_YEAR;

  const orgs = ORGS.filter((o) => units.visible.some((u) => u.org === o.id));
  const chosen = units.get(params.unit ?? (params.org ? undefined : cUnit));
  const wantedOrg = params.org ?? chosen?.org ?? cOrg;
  const org: Org =
    isOrg(wantedOrg) && (!orgs.length || orgs.some((o) => o.id === wantedOrg))
      ? wantedOrg
      : (orgs[0]?.id ?? "AKUHS");
  const unit =
    chosen && chosen.org === org &&
    (units.isVisible(chosen.id) || units.subs(chosen.id).some((s) => units.isVisible(s.id)))
      ? chosen
      : undefined;
  return { units, year, org, orgs, unit };
}
