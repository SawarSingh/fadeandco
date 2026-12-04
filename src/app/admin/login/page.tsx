"use client";

import { useActionState } from "react";
import { login } from "../actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <div className="mx-auto max-w-sm px-5 py-24">
      <h1 className="font-display text-3xl font-semibold">Staff sign in</h1>
      <form action={action} className="mt-8 space-y-4">
        <label className="block text-sm font-medium">
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            autoFocus
            className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2.5 outline-none focus:border-ink"
          />
        </label>
        {state?.error && (
          <p role="alert" className="text-sm text-oxblood">
            {state.error}
          </p>
        )}
        <button
          disabled={pending}
          className="w-full rounded-full bg-ink px-5 py-3 font-medium text-paper hover:bg-oxblood disabled:opacity-50"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
