import Link from "next/link";
import type { Profile } from "@/lib/types";

export function NoUnits({ profile }: { profile: Profile }) {
  return (
    <div className="empty">
      {profile.role === "admin" || profile.role === "hr" ? (
        <>
          <h2 className="text-lg font-bold">No departments yet</h2>
          {profile.role === "admin" && (
            <p>
              Add them in the <Link href="/admin" className="text-brand underline">Admin</Link> area.
            </p>
          )}
        </>
      ) : (
        <>
          <h2 className="text-lg font-bold">You are not linked to a department yet</h2>
          <p>
            Ask an administrator to link you as head of department. Your department and its
            sub-departments then appear here. Plans sent to you for approval do not need this.
          </p>
        </>
      )}
    </div>
  );
}
