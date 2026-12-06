import { useSyncExternalStore } from "react";
import { onTv } from "./embedded";
import type { Swipe } from "./touch";

/* The site's Easter eggs, and which of them this browser has found. Each
   egg calls `found(id)` the moment someone discovers it; the first time,
   a small toast says so (shell/egg-toast.tsx) and the footer's counter
   moves on. Typing "eggs" anywhere, or clicking that counter, opens the
   list (shell/eggs-panel.tsx): found eggs by name, the rest as a hint. */

export const EGGS = [
  { id: "worn", name: "Old photo", hint: "My photo waves when you click it. Don't overdo it.", touchHint: "My photo waves when you tap it. Don't overdo it." },
  { id: "screensaver", name: "Screensaver", hint: "Leave the page alone for a bit, or press Z.", touchHint: "Put your phone down for half a minute with the page open." },
  { id: "brezel", name: "Brezel", hint: "Berlin has a snack. Find where Berlin is on the page." },
  { id: "hello", name: "Hello", hint: "Say hello. With your keyboard.", computer: true },
  { id: "clock", name: "Your time", hint: "The clock in the footer shows my time. Point at it to see yours.", touchHint: "The clock in the footer shows my time. Tap it to see yours." },
  { id: "zoom", name: "Closer", hint: "Zoom all the way into the Berlin globe. There is a city down there.", touchHint: "Pinch all the way into the Berlin globe. There is a city down there." },
  { id: "lights", name: "Lights out", hint: "Type what you would say before going to bed.", computer: true },
  { id: "lost", name: "Lost channel", hint: "On a page that does not exist, tune the TV below its first channel." },
  { id: "console", name: "Console", hint: "Developers look in a place most people never open.", computer: true },
  { id: "konami", name: "Konami", hint: "↑ ↑ ↓ ↓ ← → ← → B A", touchHint: "Swipe ↑ ↑ ↓ ↓ ← → ← →, then tap twice." },
  { id: "asleep", name: "Asleep", hint: "Visit when it is late at night in Berlin." },
  { id: "slow", name: "Slow motion", hint: "Hold Shift while you move through Experiments.", touchHint: "Hold a still in Experiments, rest a second finger, then slide to the next one." },
  { id: "spin", name: "Spin", hint: "Shake your pointer left and right, fast. The icons get dizzy.", touchHint: "Wiggle a finger left and right across the page, fast. The icons get dizzy." },
  { id: "scribble", name: "Scribble", hint: "Select my name." },
  { id: "copy", name: "Copycat", hint: "Take a few of my words with you." },
  { id: "away", name: "Come back", hint: "Switch to another tab and glance at this one's title.", touchHint: "Switch to another app for a moment, then come back." },
  { id: "offline", name: "Offline", hint: "Keep reading after the internet goes away." },
  { id: "txt", name: "Plain text", hint: "A version of this site with nothing but words lives at a three-letter address." },
  { id: "grid", name: "Blueprint", hint: "Type the four-letter word every layout sits on (#).", computer: true },
  { id: "print", name: "On paper", hint: "Some people still like it on paper.", computer: true },
  { id: "hobbies", name: "Hobbies", hint: "Point at each thing I do for fun.", touchHint: "Tap each thing I do for fun." },
  { id: "dodge", name: "Dodge", hint: "Try to reach me on LinkedIn.", computer: true },
  { id: "soon", name: "Hard hat", hint: "Some posts are still being written. Knock on one.", touchHint: "Some posts are still being written. Tap one." },
] as const satisfies readonly { id: string; name: string; hint: string; touchHint?: string; computer?: true }[];

export type EggId = (typeof EGGS)[number]["id"];
const IDS = new Set<string>(EGGS.map((egg) => egg.id));

/* The eggs this device can find. A phone or tablet finds most of them its
   own way (`touchHint`: swipes for the Konami code, a second finger for
   Shift, a wiggling finger for a shaken pointer); the few that need a
   keyboard, a mouse or a printer are left out of its count, and finding
   the rest finds them all. */
export function eggsFor(touch: boolean) {
  return EGGS.filter((egg) => !(touch && "computer" in egg && egg.computer));
}

/* How to find an egg, said for the device in hand. */
export function hintFor(egg: (typeof EGGS)[number], touch: boolean): string {
  return touch && "touchHint" in egg ? egg.touchHint : egg.hint;
}

/* The list as the popover shows it: eggs still to find first, found ones
   at the end, each group in its usual order. */
export function sortEggs<T extends { id: string }>(eggs: readonly T[], foundIds: readonly string[]): T[] {
  return [...eggs.filter((egg) => !foundIds.includes(egg.id)), ...eggs.filter((egg) => foundIds.includes(egg.id))];
}

/* Whether every egg this device can find has been found. */
export function allFound(list: readonly EggId[], touch: boolean): boolean {
  return eggsFor(touch).every((egg) => list.includes(egg.id));
}

/* A device with no hover and a coarse pointer: a phone or tablet. */
export function isTouchDevice(): boolean {
  return typeof matchMedia === "function" && matchMedia("(hover: none) and (pointer: coarse)").matches;
}

const KEY = "eggs:found";
export const ALL_EVENT = "eggs:all";
export const FOUND_EVENT = "eggs:found";
export const OPEN_EVENT = "eggs:open";
export const LEAVE_EVENT = "eggs:leave";

/* How the list is open: "hover" while the pointer rests on the footer's
   counter (or on the list itself), "pinned" once clicked or typed for. */
export type PanelMode = "hover" | "pinned";

/* Reads the stored list, keeping only ids that still exist, once each. */
export function parseFound(raw: string | null): EggId[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return [...new Set(list.filter((id): id is EggId => typeof id === "string" && IDS.has(id)))];
  } catch {
    return [];
  }
}

/* Adds an egg to a found list; the same list when it was already there. */
export function addFound(list: readonly EggId[], id: EggId): readonly EggId[] {
  return list.includes(id) ? list : [...list, id];
}

let cache: readonly EggId[] | null = null;
const read = (): readonly EggId[] => {
  if (cache) return cache;
  try {
    cache = parseFound(localStorage.getItem(KEY));
  } catch {
    cache = [];
  }
  return cache;
};
const listeners = new Set<() => void>();

/* Marks an egg found. True the first time, when it also announces it. */
export function found(id: EggId): boolean {
  if (typeof window === "undefined" || onTv()) return false;
  const before = read();
  const after = addFound(before, id);
  if (after === before) return false;
  cache = after;
  try {
    localStorage.setItem(KEY, JSON.stringify(after));
  } catch {
    /* A browser that keeps nothing still gets the toast for this visit. */
  }
  for (const listener of listeners) listener();
  window.dispatchEvent(new CustomEvent(FOUND_EVENT, { detail: id }));
  if (allFound(after, isTouchDevice())) window.dispatchEvent(new Event(ALL_EVENT));
  return true;
}

/* Rolls the credits again, from the list once every egg is found. */
export function rollCredits() {
  window.dispatchEvent(new Event(ALL_EVENT));
}

export function openEggs(mode: PanelMode = "pinned") {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: mode }));
}

/* The pointer left the footer's counter: a list it opened on hover closes
   unless the pointer moves onto the list. */
export function leaveEggs() {
  window.dispatchEvent(new Event(LEAVE_EVENT));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
};
const none: readonly EggId[] = [];

/* Whether this is a phone or tablet; false while prerendering. */
const subscribeTouch = (listener: () => void) => {
  const query = matchMedia("(hover: none) and (pointer: coarse)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};
export function useTouchDevice(): boolean {
  return useSyncExternalStore(subscribeTouch, isTouchDevice, () => false);
}

/* The eggs found so far; none while prerendering and before hydration. */
export function useFoundEggs(): readonly EggId[] {
  return useSyncExternalStore(subscribe, read, () => none);
}

/* Watches typed letters for a word (in any case), ignoring keys typed
   into a field. Returns the buffer to keep for the next key. */
export function typed(buffer: string, key: string, words: readonly string[]): { buffer: string; word: string | null } {
  if (key.length !== 1) return { buffer, word: null };
  const longest = Math.max(...words.map((word) => word.length));
  const next = (buffer + key.toLowerCase()).slice(-longest);
  const word = words.find((candidate) => next.endsWith(candidate)) ?? null;
  return { buffer: word ? "" : next, word };
}

/* What turns the lights out (and on again): typed with or without the
   space, since `typed` keeps spaces as they come. */
export const GOODNIGHT = ["goodnight", "good night", "lights out", "lightsout", "nightnight", "night night"];

/* The Konami code, key by key: how far into it this key gets you. */
export const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
export function konamiStep(progress: number, key: string): number {
  const expected = KONAMI[progress];
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (k === expected) return progress + 1;
  return k === KONAMI[0] ? 1 : 0;
}

/* The Konami code on a phone: the arrows are swipes, and B and A are two
   taps. A tap before the arrows are done is a wrong key, and a pause
   longer than KONAMI_GAP_MS between gestures starts over, so the taps and
   flicks of ordinary reading never add up to it. */
export const KONAMI_GAP_MS = 1500;
const SWIPE_KEYS: Record<Swipe, string> = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };
export function touchKonamiStep(progress: number, gesture: Swipe | "tap", sinceLast: number): number {
  const from = sinceLast > KONAMI_GAP_MS ? 0 : progress;
  const arrows = KONAMI.length - 2;
  const key = gesture === "tap" ? (from >= arrows ? (KONAMI[from] ?? "tap") : "tap") : SWIPE_KEYS[gesture];
  return konamiStep(from, key);
}

/* Late at night in Berlin: from 23:00 to before 07:00. */
export function isNight(hours: number): boolean {
  return hours >= 23 || hours < 7;
}

/* One pointer position along x, with when it was there. */
export type ShakeSample = { t: number; x: number };
export const SHAKE_WITHIN_MS = 900;

/* A shake: in the last `within` ms the pointer turned back on itself at
   least `turns` times, each leg at least `travel` px long. Measured by
   time and distance, not by event count: a 120Hz pointer sends a dozen
   moves for every leg of a quick shake. */
export function isShake(
  samples: readonly ShakeSample[],
  { turns = 3, travel = 24, within = SHAKE_WITHIN_MS }: { turns?: number; travel?: number; within?: number } = {},
): boolean {
  const last = samples.at(-1);
  if (!last) return false;
  const recent = samples.filter((sample) => last.t - sample.t <= within);
  const first = recent[0];
  if (!first) return false;
  let dir = 0;
  let extreme = first.x;
  let count = 0;
  for (const { x } of recent) {
    if (dir === 0) {
      if (Math.abs(x - extreme) >= travel) {
        dir = Math.sign(x - extreme);
        extreme = x;
      }
      continue;
    }
    if ((x - extreme) * dir > 0) extreme = x;
    else if ((extreme - x) * dir >= travel) {
      count += 1;
      dir = -dir;
      extreme = x;
    }
  }
  return count >= turns;
}
