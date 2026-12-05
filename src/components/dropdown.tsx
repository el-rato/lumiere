"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type DropdownOption<V extends string | number> = {
  value: V;
  label: string;
  /** Shorter text for the closed button, e.g. "★ 9" for "9 · Great". */
  short?: string;
  /** Draw a line above this option (e.g. before "Remove from list"). */
  separated?: boolean;
  /** Muted styling, for destructive choices. */
  quiet?: boolean;
};

/**
 * Our own styled select: a button that opens a listbox. Native <select> menus
 * can't be styled, so this follows the ARIA listbox pattern instead:
 * arrows / Home / End move, Enter or Space picks, Escape closes, typing jumps.
 * The menu is drawn in a layer above the page, so scrolling rows and banners
 * can't cut it off, and it flips upward when there's no room below.
 */
export function Dropdown<V extends string | number>({
  label,
  value,
  options,
  onChange,
  columns = 1,
  highlight = false,
  disabled = false,
  showLabel = true,
  size = "md",
  align = "left",
  trigger,
}: {
  label: string;
  value: V;
  options: DropdownOption<V>[];
  onChange: (v: V) => void;
  /** Lay long lists (genres) out in a grid instead of one tall column. */
  columns?: 1 | 2 | 3;
  /** Accent border when a non-default value is picked. */
  highlight?: boolean;
  disabled?: boolean;
  /** Hide the muted label inside the button (it stays as the accessible name). */
  showLabel?: boolean;
  size?: "sm" | "md";
  /** Which edge the menu lines up with. */
  align?: "left" | "right";
  /** Replace the default button look (content and classes) for compact spots like poster cards. */
  trigger?: { className: string; content: ReactNode };
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const found = options.findIndex((o) => o.value === value);
  const [active, setActive] = useState(Math.max(0, found));
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const current = found >= 0 ? options[found] : undefined;

  // Place the menu next to the button, inside the viewport.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const b = button.current?.getBoundingClientRect();
      const m = list.current;
      if (!b || !m) return;
      const gap = 6;
      const w = m.offsetWidth;
      const h = m.offsetHeight;
      const below = window.innerHeight - b.bottom;
      const top = below < h + gap && b.top > below ? b.top - h - gap : b.bottom + gap;
      let left = align === "right" ? b.right - w : b.left;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      setPos({ top, left });
    };
    place();
    list.current?.focus({ preventScroll: true });
    reveal(list.current, active);

    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!list.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    // Close when the page (not the menu itself) scrolls, so it never floats away from its button.
    const onScroll = (e: Event) => {
      if (!list.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
    // Only when opening; active scrolling is handled in move().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function show() {
    setPos(null);
    setActive(Math.max(0, found));
    setOpen(true);
  }

  function close(focusButton = true) {
    setOpen(false);
    if (focusButton) button.current?.focus();
  }

  function pick(i: number) {
    close();
    if (options[i].value !== value) onChange(options[i].value);
  }

  function move(i: number) {
    const next = Math.max(0, Math.min(options.length - 1, i));
    setActive(next);
    reveal(list.current, next);
  }

  function onListKey(e: KeyboardEvent) {
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(active + columns),
      ArrowUp: () => move(active - columns),
      ArrowRight: () => columns > 1 && move(active + 1),
      ArrowLeft: () => columns > 1 && move(active - 1),
      Home: () => move(0),
      End: () => move(options.length - 1),
      Enter: () => pick(active),
      " ": () => pick(active),
      Escape: () => close(),
    };
    if (e.key === "Tab") return close(false);
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
      return;
    }
    if (e.key.length === 1) {
      const now = e.timeStamp;
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) move(hit);
    }
  }

  const grid = columns === 3 ? "grid-cols-2 sm:grid-cols-3" : columns === 2 ? "grid-cols-2" : "grid-cols-1";
  const width = columns === 3 ? "w-[min(32rem,calc(100vw-1rem))]" : columns === 2 ? "w-80" : "w-56";

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={current ? `${label}: ${current.label}` : label}
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open) close();
          else show();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
        className={
          trigger?.className ??
          `flex items-center gap-1.5 border bg-surface text-sm transition-colors hover:border-muted disabled:opacity-60 ${
            size === "sm" ? "min-h-9 rounded-lg pr-2 pl-3" : "min-h-11 rounded-xl pr-3 pl-3.5"
          } ${highlight || open ? "border-accent" : "border-line"}`
        }
      >
        {trigger ? (
          trigger.content
        ) : (
          <>
            {showLabel && <span className="text-muted">{label}</span>}
            <span className="font-bold">{current?.short ?? current?.label}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className={`ml-1 size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </>
        )}
      </button>

      {open &&
        createPortal(
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${id}-opt-${active}`}
            onKeyDown={onListKey}
            style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, opacity: pos ? 1 : 0 }}
            className={`fixed z-[60] grid max-h-[min(24rem,60vh)] ${grid} ${width} gap-0.5 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-xl shadow-black/40 outline-none`}
          >
            {options.map((o, i) => {
              const selected = i === found;
              return (
                <li
                  key={String(o.value)}
                  id={`${id}-opt-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(i)}
                  className={`flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-sm ${
                    selected ? "font-bold text-accent" : o.quiet ? "text-muted" : "text-text"
                  } ${i === active ? "bg-surface-2" : ""} ${o.separated ? "mt-1 border-t border-line pt-1" : ""}`}
                >
                  <span className="truncate">{o.label}</span>
                  {selected && (
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}

/** Scroll inside the menu only, never the page. */
function reveal(el: HTMLElement | null, i: number) {
  const item = el?.querySelector<HTMLElement>(`[data-index="${i}"]`);
  if (!el || !item) return;
  if (item.offsetTop < el.scrollTop) el.scrollTop = item.offsetTop - 6;
  else if (item.offsetTop + item.offsetHeight > el.scrollTop + el.clientHeight)
    el.scrollTop = item.offsetTop + item.offsetHeight - el.clientHeight + 6;
}
