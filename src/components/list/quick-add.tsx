"use client";

import { useState } from "react";
import { quickStatus } from "@/app/actions/list";
import { statusesFor, statusLabel, type ListStatus } from "@/lib/list/labels";
import { Dropdown, type DropdownOption } from "../dropdown";
import { StatusIcon, STATUS_TONE } from "./status";
import { useListAction } from "./use-list-action";

type Value = ListStatus | "remove" | "";

/**
 * The one-tap list control on every poster card: "+" when the title isn't on
 * your list, its status when it is. Works for titles we haven't imported yet.
 */
export function QuickAdd({
  mediaType,
  tmdbId,
  name,
  status,
}: {
  mediaType: "movie" | "tv";
  tmdbId: number;
  name: string;
  status: ListStatus | null;
}) {
  const { run, pending, error } = useListAction();
  const [picked, setPicked] = useState<Value | null>(null);
  // Show the choice right away while it saves.
  const shown = pending && picked !== null ? (picked === "remove" ? null : (picked as ListStatus)) : status;

  const options: DropdownOption<Value>[] = statusesFor(mediaType).map((s) => ({
    value: s,
    label: statusLabel(s, mediaType),
  }));
  if (status)
    options.push({
      value: "remove",
      label: "Remove from list",
      separated: true,
      quiet: true,
    });

  return (
    <div className="absolute top-1.5 right-1.5 z-10">
      <Dropdown<Value>
        label={shown ? `List status for ${name}` : `Add ${name} to your list`}
        value={shown ?? ""}
        options={options}
        align="right"
        onChange={(v) => {
          setPicked(v);
          run(
            () => quickStatus(mediaType, tmdbId, v),
            undefined,
            v === "remove" || v === ""
              ? undefined
              : {
                  intent: { kind: "quickStatus", mediaType, tmdbId, status: v },
                  todo: `add ${name} to ${statusLabel(v, mediaType)}`,
                  done: `Added ${name} to ${statusLabel(v, mediaType)}`,
                },
          );
        }}
        trigger={{
          className: shown
            ? `animate-pop flex h-7 items-center gap-1 rounded-full pr-2.5 pl-2 text-xs font-bold shadow-md shadow-black/40 ${STATUS_TONE[shown].solid}`
            : "grid size-8 place-items-center rounded-full bg-black/70 text-white shadow-md backdrop-blur transition-colors hover:bg-accent hover:text-accent-ink",
          content: shown ? (
            <span key={shown} className="flex items-center gap-1">
              <StatusIcon status={shown} className="size-3.5" />
              {statusLabel(shown, mediaType)}
            </span>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M10 4v12M4 10h12" strokeLinecap="round" />
            </svg>
          ),
        }}
      />
      {error && (
        <p role="alert" className="absolute top-9 right-0 w-44 rounded-lg bg-black/90 p-2 text-xs text-white">
          {error}
        </p>
      )}
    </div>
  );
}
