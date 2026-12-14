"use client";

import { useActionState } from "react";
import { setUsername, type UsernameState } from "./actions";

export function UsernameForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<UsernameState, FormData>(setUsername, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="username" className="text-sm font-semibold">
        Username
      </label>
      <input
        id="username"
        name="username"
        required
        minLength={3}
        maxLength={20}
        pattern="[A-Za-z0-9_]{3,20}"
        autoComplete="username"
        aria-describedby="username-help"
        className="min-h-11 rounded-xl border border-line bg-bg px-3 text-text"
      />
      <p id="username-help" className="text-sm text-muted">
        Your profile will be at /u/your-name. Letters, numbers and underscores.
      </p>
      {state.error && (
        <p role="alert" className="text-sm text-accent">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="min-h-11 rounded-full bg-accent font-semibold text-accent-ink disabled:opacity-60">
        {pending ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}
