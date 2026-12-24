import type { Watching } from "../messages";
import * as z from "zod";

/** How to read one streaming site. Class names there change often, so prefer page data, labels and test ids. */
export type Site = {
  /** Finds the main video, never ads or previews. */
  video: string;
  /** What the player itself says is playing; null when it isn't saying (controls hidden). */
  player: (video: HTMLVideoElement) => Watching | null | Promise<Watching | null>;
  /** What the page around the player says: used only when the player never said. */
  page: () => Watching | null;
};

export const text = (root: ParentNode | null | undefined, selector: string) => {
  const found = root?.querySelector(selector)?.textContent.trim();
  return found === undefined || found === "" ? null : found;
};

/** "S2 E5", "S2, E5", "Season 2, Ep. 5", "Season 2, Episode 5" anywhere in the text, and the text without it. */
export function findEpisode(value: string | null | undefined) {
  const match = /\b(?:S|Season\s+)(\d+)\s*[,·:]?\s*(?:E|Ep\.?\s*|Episode\s+)(\d+)\b/i.exec(value ?? "");
  return match ? { season: Number(match[1]), episode: Number(match[2]) } : null;
}

/** Every schema.org block on the page that fits the shape. */
export function pageData<T>(schema: z.ZodType<T>): T[] {
  return [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
    try {
      const data: unknown = JSON.parse(script.textContent);
      return (Array.isArray(data) ? data : [data]).flatMap((d) => {
        const parsed = schema.safeParse(d);
        return parsed.success ? [parsed.data] : [];
      });
    } catch {
      return [];
    }
  });
}

export const yearOf = (date: string | undefined) => {
  const match = /^\d{4}/.exec(date ?? "");
  return match ? Number(match[0]) : null;
};
