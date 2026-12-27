import { NoUnits } from "@/components/NoUnits";
import { OrgTheme } from "@/components/OrgTheme";
import { ParamSelect } from "@/components/ParamSelect";
import { RememberSelection } from "@/components/RememberSelection";
import { getProfile } from "@/lib/auth";
import { getSelection } from "@/lib/units";

export default async function OrganizationPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const [profile, { year, org, orgs, unit }] = await Promise.all([
    getProfile(),
    getSelection(await searchParams),
  ]);
  if (!orgs.length) return <NoUnits profile={profile} />;

  return (
    <div className="max-w-xl rounded-2xl border border-brand-line bg-brand-soft p-6">
      <OrgTheme org={org} />
      <RememberSelection year={year} org={org} unit={unit?.id} />
      <ParamSelect
        name="org"
        label="Organization"
        value={org}
        options={orgs.map((o) => ({ value: o.id, label: `${o.id} · ${o.name}` }))}
      />
    </div>
  );
}
