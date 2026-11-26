"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signInFromLink } from "@/app/login/actions";

// Where emailed approval links arrive. Supabase puts the session tokens in the URL
// fragment, which only the browser can read, so this page hands them to the server.
export default function LandingPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const next = new URLSearchParams(window.location.search).get("next") ?? "/";
    const access = hash.get("access_token");
    const refresh = hash.get("refresh_token");
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    const run = async () => {
      if (access && refresh) await signInFromLink(access, refresh, next);
      else
        setError(
          hash.get("error_description")?.replace(/\+/g, " ") ??
            "This link is no longer valid. Links can be used once and expire after a while.",
        );
    };
    void run();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card max-w-sm text-center text-sm">
        {error ? (
          <>
            <p className="text-rose-700">{error}</p>
            <p className="mt-3 text-slate-600">
              You can still{" "}
              <Link href="/login" className="font-medium text-indigo-600 hover:underline">
                sign in
              </Link>{" "}
              with the same email address; the plan will be waiting on your dashboard.
            </p>
          </>
        ) : (
          <p className="text-slate-600">Opening the plan…</p>
        )}
      </div>
    </main>
  );
}
