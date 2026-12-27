"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type Option = { value: string; label: string };

// A drop-down that keeps its value in the page address. `clears` lists the parameters that
// no longer apply once this one changes (a unit when the organization changes, for example).
export function ParamSelect({
  name,
  label,
  value,
  options,
  clears = [],
  empty,
}: {
  name: string;
  label: string;
  value: string;
  options: Option[];
  clears?: string[];
  empty?: string;
}) {
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams();
  const [pending, start] = useTransition();

  return (
    <label className="block">
      <span className="label">{label}</span>
      <select
        className="input"
        value={value}
        disabled={!options.length}
        aria-busy={pending}
        onChange={(e) => {
          const next = new URLSearchParams(search);
          clears.forEach((c) => next.delete(c));
          next.set(name, e.target.value);
          start(() => router.replace(`${path}?${next}`, { scroll: false }));
        }}
      >
        {!options.length && <option value="">{empty ?? "None"}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}
