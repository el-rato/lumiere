"use client";

import { SCORE_LABELS } from "@/lib/list/labels";
import { Dropdown, type DropdownOption } from "../dropdown";

const OPTIONS: DropdownOption<number>[] = [
  { value: 0, label: "No score", short: "–" },
  ...[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${n} · ${SCORE_LABELS[n]}`, short: `★ ${n}` })),
];

/** Score 1–10 with plain-language labels; picking "No score" clears it. */
export function ScorePicker({
  score,
  onChange,
  disabled,
  size,
  label = "Your score",
}: {
  score: number | null;
  onChange: (score: number | null) => void;
  disabled?: boolean;
  size?: "sm" | "md";
  label?: string;
}) {
  return (
    <Dropdown
      label={label}
      value={score ?? 0}
      options={size === "sm" ? OPTIONS : OPTIONS.map(({ short, ...o }) => ({ ...o, short: o.value ? undefined : short }))}
      onChange={(v) => onChange(v || null)}
      disabled={disabled}
      highlight={Boolean(score)}
      size={size}
    />
  );
}
