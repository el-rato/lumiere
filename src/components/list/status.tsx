import { statusLabel, type ListStatus } from "@/lib/list/labels";

/** Colour classes per status. Written out in full so Tailwind finds them. */
export const STATUS_TONE: Record<ListStatus, { text: string; solid: string; soft: string; bar: string }> = {
  watching: {
    text: "text-st-watching",
    solid: "bg-st-watching text-st-ink",
    soft: "bg-st-watching/12 text-st-watching ring-1 ring-st-watching/30",
    bar: "bg-st-watching",
  },
  completed: {
    text: "text-st-completed",
    solid: "bg-st-completed text-st-ink",
    soft: "bg-st-completed/12 text-st-completed ring-1 ring-st-completed/30",
    bar: "bg-st-completed",
  },
  on_hold: {
    text: "text-st-on-hold",
    solid: "bg-st-on-hold text-st-ink",
    soft: "bg-st-on-hold/12 text-st-on-hold ring-1 ring-st-on-hold/30",
    bar: "bg-st-on-hold",
  },
  dropped: {
    text: "text-st-dropped",
    solid: "bg-st-dropped text-st-ink",
    soft: "bg-st-dropped/12 text-st-dropped ring-1 ring-st-dropped/30",
    bar: "bg-st-dropped",
  },
  plan_to_watch: {
    text: "text-st-plan",
    solid: "bg-st-plan text-st-ink",
    soft: "bg-st-plan/12 text-st-plan ring-1 ring-st-plan/30",
    bar: "bg-st-plan",
  },
};

/** Play, check, pause, stop and bookmark: one shape per status, so it reads without colour too. */
export function StatusIcon({ status, className = "size-4" }: { status: ListStatus; className?: string }) {
  const common = {
    "aria-hidden": true,
    viewBox: "0 0 20 20",
    className,
  } as const;
  switch (status) {
    case "watching":
      return (
        <svg {...common} fill="currentColor">
          <path d="M6.5 4.6v10.8c0 .8.9 1.3 1.6.8l8-5.4a1 1 0 0 0 0-1.6l-8-5.4c-.7-.5-1.6 0-1.6.8Z" />
        </svg>
      );
    case "completed":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="m4.5 10.5 3.6 3.6 7.4-8.2" />
        </svg>
      );
    case "on_hold":
      return (
        <svg {...common} fill="currentColor">
          <rect x="5" y="4" width="3.6" height="12" rx="1.2" />
          <rect x="11.4" y="4" width="3.6" height="12" rx="1.2" />
        </svg>
      );
    case "dropped":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path d="m5.5 5.5 9 9m0-9-9 9" />
        </svg>
      );
    case "plan_to_watch":
      return (
        <svg {...common} fill="currentColor">
          <path d="M5.5 3.5h9a1 1 0 0 1 1 1v12.2a.6.6 0 0 1-1 .5L10 13.6l-4.5 3.6a.6.6 0 0 1-1-.5V4.5a1 1 0 0 1 1-1Z" />
        </svg>
      );
  }
}

/** A small coloured tag: icon + label. */
export function StatusBadge({
  status,
  mediaType,
  variant = "soft",
  className = "",
}: {
  status: ListStatus;
  mediaType: "movie" | "tv";
  variant?: "soft" | "solid";
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_TONE[status][variant]} ${className}`}
    >
      <StatusIcon status={status} className="size-3.5" />
      {statusLabel(status, mediaType)}
    </span>
  );
}
