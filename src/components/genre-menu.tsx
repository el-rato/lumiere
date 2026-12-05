"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export type GenreChoice = { id: number; name: string; subs: { slug: string; label: string }[] };

/**
 * Genre picker with subgenres. A button opens a list of genres; pointing at a
 * genre (or moving to it with the arrow keys) shows its subgenres in a second
 * column beside it. Clicking a genre picks the whole genre; clicking a
 * subgenre picks just that.
 *
 * Phones and other touch screens have no hover and no room for two columns,
 * so there a tap on a genre with subgenres opens its subgenre list in place,
 * with "All <genre>" first and a Back row.
 *
 * Keyboard: arrows / Home / End / typing move, Enter or Space picks,
 * Right arrow goes into the subgenres, Left arrow comes back, Escape closes.
 */
export function GenreMenu({
  genres,
  genre,
  sub,
  onChange,
}: {
  genres: GenreChoice[];
  genre?: number;
  sub?: string;
  onChange: (genre: number | undefined, sub: string | undefined) => void;
}) {
  const id = useId();
  const all: GenreChoice = { id: 0, name: "All genres", subs: [] };
  const rows = [all, ...genres];
  const current = genres.find((g) => g.id === genre);
  const currentSub = current?.subs.find((s) => s.slug === sub);
  const selectedRow = Math.max(0, rows.findIndex((g) => g.id === (genre ?? 0)));

  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  /** Highlighted genre row; in the two-column layout its subgenres are shown. */
  const [active, setActive] = useState(selectedRow);
  /** Which list has the keyboard: genres, or the subgenres of the active genre. */
  const [pane, setPane] = useState<"genres" | "subs">("genres");
  /** Highlighted subgenre row (0 = "All <genre>"). */
  const [subActive, setSubActive] = useState(0);

  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const genreList = useRef<HTMLUListElement>(null);
  const subList = useRef<HTMLUListElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const typed = useRef({ text: "", at: 0 });

  const shown = rows[active];
  const subRows = shown.id ? [{ slug: "", label: `All ${shown.name.toLowerCase()}` }, ...shown.subs] : [];
  // Narrow screens show one list at a time.
  const showGenres = wide || pane === "genres";
  const showSubs = wide || pane === "subs";

  // Place the panel under the button, inside the viewport; close on outside click or page scroll.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const b = button.current?.getBoundingClientRect();
      const m = panel.current;
      if (!b || !m) return;
      const gap = 6;
      const below = window.innerHeight - b.bottom;
      const top = below < m.offsetHeight + gap && b.top > below ? b.top - m.offsetHeight - gap : b.bottom + gap;
      const left = Math.max(8, Math.min(b.left, window.innerWidth - m.offsetWidth - 8));
      setPos({ top, left });
    };
    place();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [open, wide, pane, active]);

  // Keep the keyboard in the list that's in use, and its highlighted row in view.
  useLayoutEffect(() => {
    if (!open) return;
    const list = pane === "subs" ? subList.current : genreList.current;
    list?.focus({ preventScroll: true });
    reveal(list, pane === "subs" ? subActive : active);
  }, [open, pane, active, subActive]);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  function show() {
    setWide(window.matchMedia("(hover: hover) and (min-width: 640px)").matches);
    setPos(null);
    setActive(selectedRow);
    const subIndex = current?.subs.findIndex((s) => s.slug === sub) ?? -1;
    // Reopen where the current pick is: inside its subgenres if one is chosen.
    setPane(currentSub ? "subs" : "genres");
    setSubActive(subIndex + 1);
    setOpen(true);
  }

  function close(focusButton = true) {
    clearTimeout(hoverTimer.current);
    setOpen(false);
    if (focusButton) button.current?.focus();
  }

  function pick(g: number, s?: string) {
    close();
    if ((g || undefined) !== genre || s !== sub) onChange(g || undefined, s);
  }

  function enterSubs(i = active) {
    if (!rows[i].subs.length) return;
    setActive(i);
    setSubActive(0);
    setPane("subs");
  }

  function moveGenre(i: number) {
    clearTimeout(hoverTimer.current);
    setActive(Math.max(0, Math.min(rows.length - 1, i)));
  }

  function chooseGenre(i: number) {
    // On narrow screens a genre with subgenres opens them; "All <genre>" then picks it.
    if (!wide && rows[i].subs.length) enterSubs(i);
    else pick(rows[i].id);
  }

  function onGenreKey(e: KeyboardEvent) {
    const keys: Record<string, () => void> = {
      ArrowDown: () => moveGenre(active + 1),
      ArrowUp: () => moveGenre(active - 1),
      Home: () => moveGenre(0),
      End: () => moveGenre(rows.length - 1),
      ArrowRight: () => enterSubs(),
      Enter: () => chooseGenre(active),
      " ": () => chooseGenre(active),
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
      const hit = rows.findIndex((g) => g.name.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) moveGenre(hit);
    }
  }

  function onSubKey(e: KeyboardEvent) {
    const move = (i: number) => setSubActive(Math.max(0, Math.min(subRows.length - 1, i)));
    const pickSub = () => pick(shown.id, subRows[subActive].slug || undefined);
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(subActive + 1),
      ArrowUp: () => move(subActive - 1),
      Home: () => move(0),
      End: () => move(subRows.length - 1),
      ArrowLeft: () => setPane("genres"),
      Enter: pickSub,
      " ": pickSub,
      Escape: () => close(),
    };
    if (e.key === "Tab") return close(false);
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  }

  const buttonText = currentSub ? currentSub.label : (current?.name ?? "All genres");
  const optionClass = (selected: boolean, highlighted: boolean) =>
    `flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-sm ${
      selected ? "font-bold text-accent" : "text-text"
    } ${highlighted ? "bg-surface-2" : ""}`;

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-genres` : undefined}
        aria-label={`Genre: ${current ? (currentSub ? `${current.name}, ${currentSub.label}` : current.name) : "All genres"}`}
        onClick={(e) => {
          e.preventDefault();
          if (open) close();
          else show();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
        className={`flex min-h-11 items-center gap-1.5 rounded-xl border bg-surface pr-3 pl-3.5 text-sm transition-colors hover:border-muted ${
          genre || open ? "border-accent" : "border-line"
        }`}
      >
        <span className="text-muted">Genre</span>
        <span className="font-bold">{buttonText}</span>
        <Chevron className={`ml-1 size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open &&
        createPortal(
          <div
            ref={panel}
            style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, opacity: pos ? 1 : 0 }}
            className={`fixed z-[60] flex max-h-[min(26rem,65vh)] rounded-xl border border-line bg-surface p-1 shadow-xl shadow-black/40 ${
              wide ? "w-[30rem]" : "w-[min(20rem,calc(100vw-1rem))]"
            }`}
          >
            <p id={`${id}-hint`} className="sr-only">
              Genres with subgenres: press the right arrow to see them.
            </p>
            {showGenres && (
              <ul
                ref={genreList}
                id={`${id}-genres`}
                role="listbox"
                tabIndex={-1}
                aria-label="Genre"
                aria-describedby={`${id}-hint`}
                aria-activedescendant={`${id}-g-${active}`}
                onKeyDown={onGenreKey}
                className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-y-auto outline-none"
              >
                {rows.map((g, i) => {
                  const selected = i === selectedRow;
                  const highlighted = i === active && (pane === "genres" || wide);
                  return (
                    <li
                      key={g.id}
                      id={`${id}-g-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => {
                        if (!wide) return;
                        // A short pause, so moving across to the subgenres doesn't switch genres on the way.
                        clearTimeout(hoverTimer.current);
                        hoverTimer.current = setTimeout(() => {
                          setActive(i);
                          setPane("genres");
                        }, 120);
                      }}
                      onMouseLeave={() => clearTimeout(hoverTimer.current)}
                      onClick={() => chooseGenre(i)}
                      className={optionClass(selected, highlighted)}
                    >
                      <span className="truncate">
                        {g.name}
                        {g.subs.length > 0 && <span className="sr-only">, has subgenres</span>}
                      </span>
                      {g.subs.length > 0 ? (
                        <Chevron className="size-4 shrink-0 -rotate-90 text-muted" />
                      ) : (
                        selected && <Check />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {showSubs && (
              <div className={`flex min-w-0 flex-1 flex-col ${wide ? "ml-1 border-l border-line pl-1" : ""}`}>
                {!wide && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setPane("genres")}
                    className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:text-text"
                  >
                    <Chevron className="size-4 rotate-90" /> All genres
                  </button>
                )}
                {subRows.length === 0 && (
                  <p className="px-3 py-2 text-sm text-muted">
                    {shown.id ? `No subgenres for ${shown.name} yet.` : "Point at a genre to see its subgenres."}
                  </p>
                )}
                <ul
                  ref={subList}
                  role="listbox"
                  tabIndex={-1}
                  aria-label={`${shown.name} subgenres`}
                  aria-activedescendant={pane === "subs" ? `${id}-s-${subActive}` : undefined}
                  onKeyDown={onSubKey}
                  className="flex flex-col gap-0.5 overflow-y-auto outline-none"
                >
                  {subRows.map((s, i) => {
                    const selected = shown.id === genre && (s.slug || undefined) === sub;
                    return (
                      <li
                        key={s.slug || "all"}
                        id={`${id}-s-${i}`}
                        data-index={i}
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => {
                          clearTimeout(hoverTimer.current);
                          setSubActive(i);
                          if (wide) setPane("subs");
                        }}
                        onClick={() => pick(shown.id, s.slug || undefined)}
                        className={`${optionClass(selected, pane === "subs" && i === subActive)} ${
                          i === 0 ? "mb-0.5 border-b border-line" : ""
                        }`}
                      >
                        <span className="truncate">{s.label}</span>
                        {selected && <Check />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

function Chevron({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Scroll inside the list only, never the page. */
function reveal(el: HTMLElement | null, i: number) {
  const item = el?.querySelector<HTMLElement>(`[data-index="${i}"]`);
  if (!el || !item) return;
  if (item.offsetTop - el.offsetTop < el.scrollTop) el.scrollTop = item.offsetTop - el.offsetTop - 6;
  else if (item.offsetTop - el.offsetTop + item.offsetHeight > el.scrollTop + el.clientHeight)
    el.scrollTop = item.offsetTop - el.offsetTop + item.offsetHeight - el.clientHeight + 6;
}
