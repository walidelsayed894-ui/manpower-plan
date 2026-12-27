"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  className = "btn btn-primary",
  busy = false,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  const pending = useFormStatus().pending || busy;
  return (
    <button type="submit" className={className} disabled={pending} {...rest}>
      {pending ? "Please wait…" : children}
    </button>
  );
}
