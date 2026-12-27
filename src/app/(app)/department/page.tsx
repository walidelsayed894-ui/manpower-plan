import { UnitView } from "@/components/UnitView";

export default async function DepartmentPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; org?: string; unit?: string; notice?: string; error?: string }>;
}) {
  return <UnitView level="department" params={await searchParams} />;
}
