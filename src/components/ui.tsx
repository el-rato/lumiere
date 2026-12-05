import Link from "next/link";
import type { ReactNode } from "react";

/** Small shared building blocks. Tabs and filters are plain links so their state lives in the URL. */

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export type TabLink = {
  href: string;
  label: string;
  active: boolean;
  count?: number;
  icon?: ReactNode;
};

/** A row of tabs that scrolls sideways on phones instead of wrapping or hiding behind a menu. */
export function TabLinks({ tabs, label }: { tabs: TabLink[]; label: string }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <ul className="flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              scroll={false}
              className={`-mb-px flex min-h-11 items-center gap-2 border-b-2 px-3 font-semibold whitespace-nowrap transition-colors ${
                t.active ? "border-accent text-text" : "border-transparent text-muted hover:text-text"
              }`}
            >
              {t.icon}
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${t.active ? "bg-accent text-accent-ink" : "bg-surface-2 text-muted"}`}
                >
                  {t.count}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Pagination({ page, totalPages, hrefFor }: { page: number; totalPages: number; hrefFor: (p: number) => string }) {
  if (totalPages <= 1) return null;
  const btn = "flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 font-semibold hover:border-muted";
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={btn}>
          ← Previous
        </Link>
      ) : (
        <span className={`${btn} pointer-events-none opacity-40`}>← Previous</span>
      )}
      <span className="text-sm text-muted">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className={btn}>
          Next →
        </Link>
      ) : (
        <span className={`${btn} pointer-events-none opacity-40`}>Next →</span>
      )}
    </nav>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <p className="text-lg font-bold">{title}</p>
      {children && <div className="max-w-md text-muted">{children}</div>}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-5 font-bold transition-colors ${
        variant === "primary"
          ? "bg-accent text-accent-ink hover:brightness-110"
          : "border border-line bg-surface hover:border-muted"
      }`}
    >
      {children}
    </Link>
  );
}

/** First value of a search param, as a string. */
export function param(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export function pageParam(v: string | string[] | undefined, max = 500) {
  const n = Number(param(v));
  return Number.isInteger(n) && n >= 1 ? Math.min(n, max) : 1;
}

/** Big outlined numerals; the top three are filled in. */
export function RankNumber({ rank, size = "md" }: { rank: number; size?: "md" | "lg" }) {
  const top = rank <= 3;
  return (
    <span
      className={`shrink-0 text-center leading-none font-black tracking-tighter tabular-nums ${
        size === "lg" ? "w-12 text-4xl" : "w-8 text-[28px]"
      } ${top ? "text-accent" : "text-transparent [-webkit-text-stroke:1.25px_var(--muted)]"}`}
    >
      {rank}
    </span>
  );
}
