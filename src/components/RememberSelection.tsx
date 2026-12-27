"use client";

import { useEffect } from "react";

// Remembers the chosen year, organization and unit, so the other tabs open on the same ones.
export function RememberSelection({ year, org, unit }: { year: number; org: string; unit?: string }) {
  useEffect(() => {
    const value = encodeURIComponent([year, org, unit ?? ""].join("|"));
    document.cookie = `mp-selection=${value}; path=/; max-age=31536000; samesite=lax`;
  }, [year, org, unit]);
  return null;
}
