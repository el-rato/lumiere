import { h } from "./dom";

/** The message shown over the streaming page. Lives in its own shadow root so page styles can't touch it. */

const CSS = `
  .box { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: 18px; background: #1c1c1e; color: #f5f5f7;
    border: 1px solid rgb(255 255 255 / 0.2); box-shadow: 0 8px 30px rgb(0 0 0 / 0.5); font: 500 16px/1.4 system-ui, sans-serif; }
  p { margin: 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 20px; background: #3a3a3c; color: #f5f5f7; font: inherit; font-weight: 600; cursor: pointer; }
  button:hover { background: #505054; }
  button:focus-visible { outline: 2px solid #f5f5f7; outline-offset: 2px; }
  .score { min-width: 40px; padding: 0; }
`;
const PLACE = "position: fixed; inset: auto 24px 24px auto; width: min(380px, calc(100vw - 48px)); margin: 0; padding: 0; border: 0; background: none;";
/** By number of buttons: nothing to press, one, or a question. */
const SHOW_MS = [5_000, 12_000, 45_000];

/** Players pause, seek or leave full screen on these; pressing our buttons shouldn't. */
const PLAYER_EVENTS = ["click", "dblclick", "pointerdown", "pointerup", "mousedown", "mouseup", "keydown", "keyup"];

let host: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export const isToastShown = () => host !== null;

export function hideToast() {
  clearTimeout(timer);
  host?.remove();
  host = null;
}

export function showToast(message: string, actions: HTMLButtonElement[]) {
  hideToast();
  // A popover sits above everything on the page, including a full-screen player.
  host = h("div", {});
  host.setAttribute("popover", "manual");
  host.style.cssText = PLACE;
  const root = host.attachShadow({ mode: "closed" });
  root.append(h("style", {}, CSS), h("div", { class: "box", role: "status" }, h("p", {}, message), h("div", { class: "actions" }, ...actions)));
  for (const type of PLAYER_EVENTS) host.addEventListener(type, (event) => event.stopPropagation());
  // While something is full screen, only what's inside it can be clicked.
  const player = document.fullscreenElement;
  (player && !(player instanceof HTMLVideoElement) ? player : document.documentElement).append(host);
  host.showPopover();
  timer = setTimeout(hideToast, SHOW_MS[Math.min(actions.length, 2)]);
}
