"use client";

import { useActionState, useState } from "react";
import { signInWithPassword, type PasswordSignInState } from "./actions";
import { MagicLinkForm } from "./magic-link-form";

/** Email sign-in: a magic link by default, or a password for accounts that set one in Settings. */
export function EmailSignIn({ next }: { next: string }) {
  const [mode, setMode] = useState<"link" | "password">("link");
  return (
    <div className="flex flex-col gap-3">
      {mode === "link" ? <MagicLinkForm next={next} /> : <PasswordSignInForm next={next} />}
      <button
        type="button"
        onClick={() => setMode(mode === "link" ? "password" : "link")}
        className="self-center text-sm font-semibold text-muted underline-offset-4 hover:text-text hover:underline"
      >
        {mode === "link" ? "Sign in with a password instead" : "Email me a sign-in link instead"}
      </button>
    </div>
  );
}

function PasswordSignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<PasswordSignInState, FormData>(signInWithPassword, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="pw-email" className="text-sm font-semibold">
        Email
      </label>
      <input
        id="pw-email"
        name="email"
        key={state.email}
        defaultValue={state.email}
        type="email"
        autoComplete="email"
        required
        className="min-h-11 rounded-xl border border-line bg-bg px-3 text-text"
      />
      <label htmlFor="pw-password" className="mt-1 text-sm font-semibold">
        Password
      </label>
      <input
        id="pw-password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        aria-describedby={state.error ? "pw-error" : undefined}
        className="min-h-11 rounded-xl border border-line bg-bg px-3 text-text"
      />
      {state.error && (
        <p id="pw-error" role="alert" className="text-sm text-accent">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="min-h-11 rounded-xl border border-line bg-surface-2 font-bold hover:border-muted disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-sm text-muted">Forgot it? Use an email link, then set a new password in Settings.</p>
    </form>
  );
}
