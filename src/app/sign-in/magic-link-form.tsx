"use client";

import { useActionState } from "react";
import { sendMagicLink, type MagicLinkState } from "./actions";

export function MagicLinkForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<MagicLinkState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-xl border border-line bg-surface-2 p-4">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="text-sm font-semibold">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        aria-describedby={state.status === "error" ? "email-error" : undefined}
        className="min-h-11 rounded-xl border border-line bg-bg px-3 text-text"
      />
      {state.status === "error" && (
        <p id="email-error" role="alert" className="text-sm text-accent">
          {state.message}
        </p>
      )}
      <button
        disabled={pending}
        className="min-h-11 rounded-xl border border-line bg-surface-2 font-bold hover:border-muted disabled:opacity-60"
      >
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
