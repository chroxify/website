/* The 404 page's TV (pages/not-found.tsx): the page that is not there is
   a channel with no signal, and the dial tunes to the pages that are.
   Below the first channel there is one more, the set's own test card: an
   Easter egg. The rules live here as plain functions. */

export type Channel = { number: number; name: string; path: string | null };

/* The missing page's own channel: nothing but static. */
export const NO_SIGNAL = 404;
/* The test card, one turn below the first channel. */
export const TEST_CARD = 0;

export const CHANNELS: readonly Channel[] = [
  { number: TEST_CARD, name: "Test card", path: null },
  { number: 1, name: "Home", path: "/" },
  { number: 2, name: "Writing", path: "/writing" },
  { number: 3, name: "Crafts", path: "/crafts" },
  { number: 4, name: "Latest post", path: "/writing/compaction-is-the-wrong-primitive" },
  { number: 5, name: "Plain text", path: "/txt" },
  { number: NO_SIGNAL, name: "No signal", path: null },
];

/* The channel `step` turns of the dial away. Up from no signal comes the
   first page; down from it the last. The test card sits below the first
   page, and one more turn down from it is no signal again, so the dial
   is a ring and never stops. */
export function tune(current: number, step: 1 | -1): number {
  const ring = [TEST_CARD, 1, 2, 3, 4, 5, NO_SIGNAL];
  const at = Math.max(0, ring.indexOf(current));
  if (current === NO_SIGNAL) return step === 1 ? 1 : 5;
  const next = ring[(at + step + ring.length) % ring.length];
  return next ?? NO_SIGNAL;
}

/* On a phone the set is turned by swiping across its glass, as a carousel
   is: a finger moving left brings the next channel, moving right the one
   before. Up and down belong to the page's scroll, so they tune nothing. */
export function swipeStep(direction: "up" | "down" | "left" | "right" | null): 1 | -1 | null {
  if (direction === "left") return 1;
  if (direction === "right") return -1;
  return null;
}

/* A digit key goes straight to its channel, if there is one. */
export function channelForKey(key: string): number | null {
  if (!/^[0-9]$/.test(key)) return null;
  const number = Number(key);
  return CHANNELS.some((channel) => channel.number === number) ? number : null;
}

export function channel(number: number): Channel {
  return CHANNELS.find((candidate) => candidate.number === number) ?? (CHANNELS.at(-1) as Channel);
}

/* The lucky channel: not on the dial, it shows one page of the site
   picked at random (a post, a craft or a case study). */
export const LUCKY = -1;

/* The on-screen display's channel number, as a set shows it. */
export function osd(number: number): string {
  if (number === LUCKY) return "LUCKY";
  return `CH ${String(number).padStart(2, "0")}`;
}

/* One page at random, never the one already on screen when there is
   another to show. `random` is in [0, 1), as Math.random. */
export function luckyPick<P extends { path: string | null }>(pages: readonly P[], last: string | null, random: () => number = Math.random): P | null {
  const pool = pages.length > 1 ? pages.filter((page) => page.path !== last) : pages;
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] ?? null;
}

export type RemoteAction =
  | { kind: "tune"; step: 1 | -1 }
  | { kind: "channel"; number: number }
  | { kind: "lucky" }
  | { kind: "watch" };

/* What a key does to the set, from anywhere on the page: the arrows, + and
   − (with or without Shift, and on the keypad) turn the dial, a digit goes
   to its channel, R (or ?) tries the lucky channel and Enter watches. Anything else is left to the page. */
export function remoteKey(key: string): RemoteAction | null {
  if (key === "ArrowUp" || key === "ArrowRight" || key === "+" || key === "=") return { kind: "tune", step: 1 };
  if (key === "ArrowDown" || key === "ArrowLeft" || key === "-" || key === "_" || key === "−")
    return { kind: "tune", step: -1 };
  if (key === "Enter") return { kind: "watch" };
  if (key === "r" || key === "R" || key === "?") return { kind: "lucky" };
  const number = channelForKey(key);
  return number === null ? null : { kind: "channel", number };
}
