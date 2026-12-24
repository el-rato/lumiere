import * as z from "zod";
import type { Watching } from "./messages";
import { markWatched, sayTracking } from "./mark";
import { appleTv } from "./sites/apple-tv";
import { hotstar } from "./sites/hotstar";
import { netflix } from "./sites/netflix";
import { primeVideo } from "./sites/prime-video";

// Zod speeds itself up with generated code, which extensions aren't allowed to run.
z.config({ jitless: true });

/** Runs on the streaming sites: notices what's playing and marks it once it's nearly over. */

const POLL_SECONDS = 3;
const DONE_AT = 0.9;
/** Seconds of real playback first, so skipping to the end or autoplay in passing doesn't count. */
const MIN_PLAYED = 120;
/** Seconds of playback before saying what's being tracked, so flicking past something stays quiet. */
const SAY_AFTER = 6;
/** Shorter than this is a trailer or a clip. */
const MIN_LENGTH = { movie: 30 * 60, tv: 4 * 60 };

function siteFor(host: string) {
  if (host.endsWith("netflix.com")) return netflix;
  if (host.endsWith("hotstar.com")) return hotstar;
  return host === "tv.apple.com" ? appleTv : primeVideo;
}
const site = siteFor(location.hostname);

/** The player's last word on each video, for when its controls (and title) are hidden. */
let lastSaid: { src: string; watching: Watching } | null = null;

async function current() {
  const video = document.querySelector<HTMLVideoElement>(site.video);
  if (!video) return null;
  const said = await site.player(video);
  if (said) lastSaid = { src: video.currentSrc, watching: said };
  const remembered = lastSaid?.src === video.currentSrc ? lastSaid.watching : null;
  const watching = said ?? remembered ?? site.page();
  return watching && { video, watching };
}

let progress = { key: "", played: 0, said: false, marked: false };

async function check() {
  const now = await current();
  if (!now) return;
  const { video, watching } = now;
  const key = JSON.stringify(watching);
  if (key !== progress.key) progress = { key, played: 0, said: false, marked: false };
  if (!video.paused) progress.played += POLL_SECONDS;

  // Not true while a length is still unknown (NaN).
  if (!(video.duration >= MIN_LENGTH[watching.mediaType])) return;
  if (!progress.said && progress.played >= SAY_AFTER) {
    progress.said = true;
    void sayTracking(watching);
  }
  if (progress.marked || progress.played < MIN_PLAYED || video.currentTime < video.duration * DONE_AT) return;
  progress.marked = true;
  void markWatched(watching);
}

const poll = () => void check().finally(() => setTimeout(poll, POLL_SECONDS * 1000));
poll();

// The popup asks what's playing in the open tab.
chrome.runtime.onMessage.addListener((_message, _sender, reply: (watching: Watching | null) => void) => {
  current().then(
    (now) => reply(now?.watching ?? null),
    () => reply(null),
  );
  return true;
});
