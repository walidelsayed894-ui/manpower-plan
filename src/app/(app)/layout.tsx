import Image from "next/image";
import { NavTabs } from "@/components/NavTabs";
import { getProfile } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/types";
import { signOut } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  const tabs = [
    { href: "/", label: "Calendar year" },
    { href: "/organization", label: "Organization" },
    { href: "/department", label: "Department" },
    { href: "/sub-department", label: "Sub-department" },
    { href: "/plans", label: "Plans" },
    { href: "/reports", label: "Reports" },
    ...(profile.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <div className="min-h-screen">
      <div className="border-b border-slate-200">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-5 gap-y-2 px-5 py-3">
          <Image
            src="/logo-akuhs.png"
            alt="Ain Al Khaleej University of Health Sciences"
            width={900}
            height={180}
            priority
            className="logo-akuhs h-13 w-auto max-w-full object-contain"
          />
          <Image
            src="/logo-akh.png"
            alt="Ain Al Khaleej Hospital"
            width={622}
            height={140}
            priority
            className="logo-akh h-13 w-auto max-w-full object-contain"
          />
          <div className="flex items-center gap-3 text-sm">
            <div className="text-right leading-tight">
              <div className="font-medium">{profile.full_name ?? profile.email}</div>
              {(profile.role === "admin" || profile.role === "hr" || profile.departments?.name) && (
                <div className="text-slate-600">
                  {ROLE_LABEL[profile.role]}
                  {profile.departments?.name ? ` · ${profile.departments.name}` : ""}
                </div>
              )}
            </div>
            <form action={signOut}>
              <button className="btn btn-secondary">Sign out</button>
            </form>
          </div>
        </div>
      </div>
      <header className="bg-brand-dark text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-x-7 gap-y-5 px-5 pt-5">
          <p className="sm:pb-6 text-3xl font-bold sm:text-4xl">Annual resource planning</p>
          <NavTabs tabs={tabs} />
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-5 pt-7 pb-16">{children}</main>
    </div>
  );
}
