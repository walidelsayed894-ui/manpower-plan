import { UnitView } from "@/components/UnitView";

export default async function SubDepartmentPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; org?: string; unit?: string; notice?: string; error?: string }>;
}) {
  return <UnitView level="sub-department" params={await searchParams} />;
}
