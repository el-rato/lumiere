type Props = Partial<Record<"class" | "type" | "name" | "placeholder" | "href" | "target" | "src" | "alt" | "value" | "role" | "aria-label", string>>;

/** A small element builder. Text is always set as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

export function button(label: string, onClick: () => void, props: Props = {}) {
  const el = h("button", { type: "button", ...props }, label);
  el.addEventListener("click", onClick);
  return el;
}
