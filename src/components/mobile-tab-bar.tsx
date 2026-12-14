"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type PointerEvent, Suspense, useState } from "react";
import { CompassIcon, HomeIcon, ListIcon, SearchIcon, TrophyIcon } from "./icons";
import { isActive } from "./nav-items";

const TABS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/discover", label: "Discover", Icon: CompassIcon },
  { href: "/search", label: "Search", Icon: SearchIcon },
  { href: "/rankings", label: "Rankings", Icon: TrophyIcon },
  { href: "/my-list", label: "My List", Icon: ListIcon },
] as const;

/** Past this many pixels a press becomes a drag of the selector. */
const DRAG_START = 8;

/** Where the selector sits, in tabs from the left (fractional while dragged). */
type Drag = { kind: "idle" } | { kind: "pressed"; startX: number } | { kind: "dragging"; at: number };

/**
 * Floating glass capsule at the bottom on phones, within thumb reach. Profile is the picture at the
 * top left (MobileProfileLink). No hamburger menu. As on iOS, the selector can be pressed and slid
 * across the tabs: it lifts, follows the finger and springs onto the nearest tab on release.
 */
export function MobileTabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-30 rounded-full glass p-1 md:hidden"
    >
      <Suspense fallback={<TabBar pathname={null} />}>
        <ActiveTabBar />
      </Suspense>
    </nav>
  );
}

function ActiveTabBar() {
  return <TabBar pathname={usePathname()} />;
}

/** The tab under the pointer, as a fraction: 0 is the middle of the first tab. */
function tabAt(e: PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const at = ((e.clientX - rect.left) / rect.width) * TABS.length - 0.5;
  return Math.min(Math.max(at, 0), TABS.length - 1);
}

function tick() {
  if ("vibrate" in navigator) navigator.vibrate(6);
}

function TabBar({ pathname }: { pathname: string | null }) {
  const router = useRouter();
  const [drag, setDrag] = useState<Drag>({ kind: "idle" });
  // A tab picked here, shown at once while its page loads (until the URL changes).
  const [picked, setPicked] = useState<{ index: number; from: string | null } | null>(null);
  const current = pathname === null ? -1 : TABS.findIndex((t) => isActive(pathname, t.href));
  const selected = picked !== null && picked.from === pathname ? picked.index : current;
  const at = drag.kind === "dragging" ? drag.at : selected;

  function move(e: PointerEvent<HTMLUListElement>) {
    if (drag.kind === "idle") return;
    if (drag.kind === "pressed" && Math.abs(e.clientX - drag.startX) < DRAG_START) return;
    // Captured only once it's a drag, so a plain tap still reaches the link.
    if (drag.kind === "pressed") e.currentTarget.setPointerCapture(e.pointerId);
    const next = tabAt(e);
    if (drag.kind === "dragging" && Math.round(next) !== Math.round(drag.at)) tick();
    setDrag({ kind: "dragging", at: next });
  }

  function release(e: PointerEvent<HTMLUListElement>) {
    const index = Math.round(tabAt(e));
    setPicked({ index, from: pathname });
    // A drag selects the tab it ends on; a tap is left to the link itself.
    if (drag.kind === "dragging") router.push(TABS[index].href);
    setDrag({ kind: "idle" });
  }

  return (
    <ul
      className="relative grid touch-none grid-cols-5 select-none"
      onPointerDown={(e) => setDrag({ kind: "pressed", startX: e.clientX })}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={() => setDrag({ kind: "idle" })}
    >
      <Selector at={at} lifted={drag.kind === "dragging"} />
      {TABS.map(({ href, label, Icon }, i) => (
        <li key={href} className="relative">
          <Link
            href={href}
            aria-current={i === current ? "page" : undefined}
            draggable={false}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium"
          >
            <Icon />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The pill behind the selected tab: follows the finger while dragged, springs (slight overshoot) otherwise. */
function Selector({ at, lifted }: { at: number; lifted: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0 left-0 w-1/5 ${
        lifted ? "" : "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.32,1.32,0.56,1)]"
      } ${at < 0 ? "opacity-0" : ""}`}
      style={{ transform: `translateX(${Math.max(at, 0) * 100}%)` }}
    >
      <span
        className={`block size-full rounded-full transition duration-300 ease-[cubic-bezier(0.32,1.4,0.56,1)] ${
          lifted ? "scale-[1.14] bg-text/20 shadow-[inset_0_1px_0_var(--glass-rim)]" : "bg-surface-2"
        }`}
      />
    </span>
  );
}
