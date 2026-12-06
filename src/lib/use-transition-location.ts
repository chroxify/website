/* The browser half of view-transition.ts: one store for the page, fed by
   the history events wouter already raises, and the location hook the
   client's <Router> uses. The prerender keeps wouter's own hook. */
import { avatarReady, within } from "./avatar-ready";
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { navigate } from "wouter/use-browser-location";
import { preloadPath } from "@/routes";
import { onTv } from "./embedded";
import { SCROLL_ARRIVED } from "./identity";
import { createScrollMemory } from "./scroll-memory";
import { createLocationStore, type HistoryChange } from "./view-transition";

type ViewTransition = { finished: Promise<unknown> };
type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => Promise<void>) => ViewTransition;
};

const doc = document as ViewTransitionDocument;
const root = document.documentElement;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

/* The site restores scroll itself (scroll-memory.ts). */
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const scroll = createScrollMemory({
  history: window.history,
  scrollY: () => window.scrollY,
  scrollTo: (y) => window.scrollTo(0, y),
  storage: (() => {
    try {
      return window.sessionStorage;
    } catch {
      return undefined;
    }
  })(),
});

/* Manual restoration also turns off the browser's restore on reload, so
   the page saves its place as it unloads and takes it back as it loads:
   once the page is tall enough to reach it (a lazy route or a dev build
   renders after this runs), for at most 1.5s, and never after the reader
   has scrolled on their own. */
window.addEventListener("pagehide", () => scroll.leave());
const resumeAt = scroll.resumeTarget(window.location.hash);
if (resumeAt !== undefined) {
  const until = performance.now() + 1500;
  let cancelled = false;
  const cancel = () => {
    cancelled = true;
  };
  const inputs = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  for (const type of inputs) window.addEventListener(type, cancel, { once: true, passive: true });
  const attempt = () => {
    if (cancelled) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max >= resumeAt || performance.now() > until) {
      window.scrollTo(0, Math.min(resumeAt, Math.max(max, 0)));
      for (const type of inputs) window.removeEventListener(type, cancel);
      return;
    }
    requestAnimationFrame(attempt);
  };
  attempt();
}

/* While a transition runs, <html> carries `data-navigating`: the CSS
   names the header only then (global.css, Page transitions), because a
   named element hides the page from its blur. `data-hero` (set by the
   pointer card when a row is clicked) lets the card fly into the page it
   opens. Both go once the transition ends. */
let started = false;
let lastKind: HistoryChange = "push";
function start(update: () => Promise<void>) {
  const begin = doc.startViewTransition;
  if (!begin) return;
  started = true;
  root.dataset.navigating = "";
  /* Back and forward return to a page already seen: it is simply there
     again, with a short crossfade and no entrance. */
  if (lastKind === "pop") root.dataset.returning = "";
  else delete root.dataset.returning;
  root.dataset.navigated = "";
  /* Leaving or reaching the home page scrolled past its intro, my photo
     and name already sit where the header's do. Their boxes still differ
     (scaled 38px against a plain 22px), and a glide between two such boxes
     bulges midway, so `data-parked` holds them still instead. */
  const parked = () => document.querySelector(".identity[data-parked]") !== null;
  if (parked()) root.dataset.parked = "";
  else delete root.dataset.parked;
  const transition = begin.call(doc, async () => {
    await update();
    await within(avatarReady(), 120);
    if (parked()) root.dataset.parked = "";
  });
  const done = () => {
    delete root.dataset.parked;
    delete root.dataset.navigating;
    delete root.dataset.returning;
    delete root.dataset.hero;
  };
  transition.finished.then(done, done);
}

const store = createLocationStore({
  read: () => window.location.pathname,
  /* A page shown inside a frame (the arcade's screen, the 404's TV) swaps
     pages without a view transition: Chrome could crash the whole tab
     running one inside a scaled iframe under the cabinet's WebGL glass. */
  start: "startViewTransition" in doc && !onTv() ? start : undefined,
  reducedMotion: () => reduce.matches,
  hidden: () => document.visibilityState === "hidden",
  preload: preloadPath,
  flush: flushSync,
  wait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
  scroll: {
    ...scroll,
    arrive(kind) {
      scroll.arrive(kind);
      window.dispatchEvent(new Event(SCROLL_ARRIVED));
    },
  },
});

/* wouter patches pushState and replaceState to raise these events when
   `wouter/use-browser-location` loads, which the import above ensures. */
const kinds: Record<string, HistoryChange> = { popstate: "pop", pushState: "push", replaceState: "replace" };
for (const [type, kind] of Object.entries(kinds)) {
  window.addEventListener(type, () => {
    started = false;
    lastKind = kind;
    store.onChange(kind);
    /* No transition ran (reduced motion, a hidden tab, the same path):
       a card waiting to fly has nowhere to go. */
    if (!started && kind !== "replace") delete root.dataset.hero;
  });
}

/* Hydrating a prerendered page needs a server snapshot too: it is the
   same path, the one the page loaded at and was rendered for. */
export function useTransitionLocation(): [string, typeof navigate] {
  return [useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot), navigate];
}

/* Start fetching my photo as soon as the client runs, ahead of the first navigation. */
if (typeof window !== "undefined") void avatarReady();
