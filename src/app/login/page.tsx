"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { signIn, signUp, type AuthState } from "./actions";

export default function LoginPage() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [inState, inAction] = useActionState<AuthState, FormData>(signIn, {});
  const [upState, upAction] = useActionState<AuthState, FormData>(signUp, {});
  const state = mode === "in" ? inState : upState;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">ManPower Plan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Departmental manpower planning and approval
          </p>
        </div>

        <form action={mode === "in" ? inAction : upAction} className="card space-y-4">
          <h2 className="text-lg font-medium">
            {mode === "in" ? "Sign in" : "Create an account"}
          </h2>

          {mode === "up" && (
            <div>
              <label className="label" htmlFor="full_name">Full name</label>
              <input className="input" id="full_name" name="full_name" required />
            </div>
          )}
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input className="input" id="email" name="email" type="email" required autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input
              className="input"
              id="password"
              name="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "in" ? "current-password" : "new-password"}
            />
          </div>

          {state.error && <p className="rounded-md bg-rose-50 p-2 text-sm text-rose-700">{state.error}</p>}
          {state.message && (
            <p className="rounded-md bg-emerald-50 p-2 text-sm text-emerald-700">{state.message}</p>
          )}

          <SubmitButton className="btn btn-primary w-full">
            {mode === "in" ? "Sign in" : "Sign up"}
          </SubmitButton>

          <p className="text-center text-sm text-slate-500">
            {mode === "in" ? "No account yet?" : "Already registered?"}{" "}
            <button
              type="button"
              className="font-medium text-indigo-600 hover:underline"
              onClick={() => setMode(mode === "in" ? "up" : "in")}
            >
              {mode === "in" ? "Create one" : "Sign in"}
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}
