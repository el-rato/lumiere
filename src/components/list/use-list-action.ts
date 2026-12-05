"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/actions/list";
import { savePending, type PendingAction } from "@/lib/list/pending";

/**
 * Runs a list action. Signed-out visitors are sent to sign in; if the caller
 * describes the action (`resume`), it's saved and finished right after sign-in.
 */
export function useListAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  /** `optimistic` runs inside the transition, so a `useOptimistic` setter called there shows the change at once. */
  function run(
    action: () => Promise<ActionResult>,
    onDone?: () => void,
    resume?: Omit<PendingAction, "at">,
    optimistic?: () => void,
  ) {
    setError(null);
    startTransition(async () => {
      optimistic?.();
      const result = await action();
      if (result.ok) {
        onDone?.();
        return;
      }
      if (result.reason === "signin") {
        if (resume) savePending(resume);
        const here = window.location.pathname + window.location.search;
        router.push(`/sign-in?next=${encodeURIComponent(here)}`);
        return;
      }
      setError(result.message);
    });
  }

  return { run, pending, error };
}
