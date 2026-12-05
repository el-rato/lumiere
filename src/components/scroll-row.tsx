"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Horizontal row with previous/next buttons on desktop; swipe on phones. No visible scrollbar. */
export function ScrollRow({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const arrow =
    "absolute top-[30%] z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface/95 text-text shadow-lg transition-opacity hover:bg-surface-2 md:grid";

  return (
    <div className="group/row relative">
      <ul
        ref={ref}
        aria-label={label}
        className="-mx-4 flex snap-x gap-4 overflow-x-auto scroll-smooth px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      <button
        type="button"
        aria-label="Scroll back"
        onClick={() => page(-1)}
        className={`${arrow} -left-3 ${edges.start ? "pointer-events-none opacity-0" : "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"}`}
        tabIndex={edges.start ? -1 : 0}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m12 5-5 5 5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Scroll forward"
        onClick={() => page(1)}
        className={`${arrow} -right-3 ${edges.end ? "pointer-events-none opacity-0" : "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"}`}
        tabIndex={edges.end ? -1 : 0}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m8 5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
