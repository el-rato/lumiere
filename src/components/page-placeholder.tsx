import type { ReactNode } from "react";

/** Temporary scaffold for pages that aren't built yet. */
export function PagePlaceholder({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      <div className="rounded-2xl border border-dashed border-line bg-surface p-6 text-muted">{children ?? "Coming soon."}</div>
    </section>
  );
}
