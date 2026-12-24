import type { ReactNode } from "react";

/** Shared layout for the privacy policy and terms: a readable column with numbered sections. */

export const CONTACT_EMAIL = "rup.acharjee18@gmail.com";
export const LEGAL_UPDATED = "25 December 2026";

export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-8 py-4 leading-relaxed">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="text-sm text-muted">Last updated {LEGAL_UPDATED}</p>
        <div className="text-muted">{intro}</div>
      </header>
      {children}
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-6">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="flex flex-col gap-3 [&_a]:underline [&_a:hover]:text-text [&_li]:ml-5 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5">
        {children}
      </div>
    </section>
  );
}

export function ContactLink() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="underline hover:text-text">
      {CONTACT_EMAIL}
    </a>
  );
}
