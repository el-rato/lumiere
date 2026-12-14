/**
 * Lines for the app's evening nudges: playful, short, never guilt-trippy. Slots in braces are
 * filled in by `line()`. Edit freely: the app shows whatever the server sends, so no app update is needed.
 */
type Line = readonly [title: string, body: string];

const LINES = {
  /** {name} */
  newEpisode: [
    ["Fresh episode, hot off the press 🔥", "A new {name} episode is out. Watch it before the group chat does."],
    ["Spoilers are coming for you 👀", "New {name} just dropped. Get there first."],
    ["Your show missed you", "{name} has a brand-new episode waiting. Snacks ready?"],
    ["Ding ding, new episode 🛎️", "{name} is back with more. Tonight's plans: sorted."],
  ],
  /** {name}, {where}, {weeks} */
  stalled: [
    ["Still paused at {where}?", "{name} has been on hold for {weeks} weeks. The cliffhanger wants closure."],
    ["Hey, you left mid-story", "{name} saved your seat at {where}. Pick up where you left off?"],
    ["{name} is wondering where you went 🥺", "{weeks} weeks since {where}. One episode tonight?"],
  ],
  /** {name}, {provider} */
  streaming: [
    ["{name} is on {provider} 📺", "It's been on your Plan to Watch. Zero excuses left."],
    ["Found it! {name} streams on {provider}", "Plan to Watch, meet Watch Tonight."],
    ["Your couch has a reservation 🛋️", "{name} is streaming on {provider}. Table for one, starting now."],
  ],
  /** {name} */
  plan: [
    ["{name} called. It misses you.", "It's been sitting on your Plan to Watch. Tonight's the night?"],
    ["Popcorn's not going to pop itself 🍿", "{name} is ready when you are."],
    ["Plot twist: you actually watch it", "{name} has waited long enough. Make tonight the night."],
    ["Swipe less, watch more ✨", "Skip the endless scrolling. {name} is already on your list."],
    ["Tonight's special: {name} 🍽️", "Freshly picked from your Plan to Watch. Serves one (or more)."],
  ],
  /** {name}, {runtime} */
  planShort: [
    ["Only {runtime}. That's it. ⏱️", "{name} is shorter than your average scroll session."],
    ["Got {runtime} tonight?", "That's all {name} needs. Press play."],
  ],
} as const satisfies Record<string, readonly Line[]>;

export type LineKind = keyof typeof LINES;

/** A random line of this kind, with its slots filled in. */
export function line(kind: LineKind, slots: Record<string, string>) {
  const options: readonly Line[] = LINES[kind];
  const [title, body] = options[Math.floor(Math.random() * options.length)];
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, key: string) => slots[key] ?? "");
  return { title: fill(title), body: fill(body) };
}
