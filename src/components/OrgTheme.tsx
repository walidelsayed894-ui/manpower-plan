import type { Org } from "@/lib/planning";

// Gives the whole page, header included, the organization's colours and logo (globals.css).
export function OrgTheme({ org }: { org: Org }) {
  return <span hidden data-page-org={org} />;
}
