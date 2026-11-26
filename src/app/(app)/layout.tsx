import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/types";
import { signOut } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="text-lg font-semibold tracking-tight text-indigo-700">
            ManPower Plan
          </Link>
          <nav className="flex gap-4 text-sm font-medium text-slate-600">
            <Link href="/" className="hover:text-slate-900">Plans</Link>
            {profile.role === "admin" && (
              <Link href="/admin" className="hover:text-slate-900">Administration</Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <div className="text-right leading-tight">
              <div className="font-medium">{profile.full_name ?? profile.email}</div>
              {(profile.role === "admin" || profile.role === "hr" || profile.departments?.name) && (
                <div className="text-xs text-slate-500">
                  {ROLE_LABEL[profile.role]}
                  {profile.departments?.name ? ` · ${profile.departments.name}` : ""}
                </div>
              )}
            </div>
            <form action={signOut}>
              <button className="btn btn-secondary px-3 py-1.5">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
