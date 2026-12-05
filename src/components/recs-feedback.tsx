"use client";

import { recFeedback } from "@/app/actions/recs";
import { Dropdown } from "./dropdown";
import { useListAction } from "./list/use-list-action";

/** The "⋯" on a pick: Not interested, Already seen, More like this. */
export function RecFeedback({ titleId, name }: { titleId: number; name: string }) {
  const { run, pending, error } = useListAction();
  return (
    <span className="flex flex-col">
      <Dropdown<string>
        label={`Feedback on ${name}`}
        value=""
        align="right"
        size="sm"
        disabled={pending}
        options={[
          { value: "more_like_this", label: "More like this" },
          { value: "already_seen", label: "Already seen it" },
          { value: "not_interested", label: "Not interested", quiet: true },
        ]}
        onChange={(action) => action && run(() => recFeedback(titleId, action))}
        trigger={{
          className:
            "grid size-8 place-items-center rounded-full text-lg leading-none text-muted transition hover:bg-surface-2 hover:text-text",
          content: <span aria-hidden="true">⋯</span>,
        }}
      />
      {error && (
        <span role="alert" className="text-xs text-accent">
          {error}
        </span>
      )}
    </span>
  );
}
