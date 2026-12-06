/* Page transitions with the View Transitions API.

   wouter reads the location through a hook. This one keeps the path in a
   single store for the whole app, so one navigation starts one transition
   however many links and routes read it. When the path changes (a link, a
   `navigate()`, or back and forward), the store asks the browser for a
   view transition: the browser freezes a picture of the old page, the
   store loads the next page's body (briefly, see PRELOAD_WAIT_MS) and
   commits the new path synchronously inside the transition, and the CSS in
   global.css crossfades the two pictures.

   No transition, and the path commits at once as wouter's own hook would:
   when the browser has no `startViewTransition`, when the reader asks for
   reduced motion, when the tab is hidden, or when only the search or hash
   changed. */

/* How long a transition waits for the next page's MDX body before it
   commits anyway. The page is frozen while it waits, so this stays short;
   the hover prefetch (prefetch.ts) usually has the body ready already. */
export const PRELOAD_WAIT_MS = 300;

type StartTransition = (update: () => Promise<void>) => unknown;

export type LocationEnv = {
  /* The path the browser is on now. */
  read: () => string;
  /* `document.startViewTransition`, bound, when the browser has it. */
  start: StartTransition | undefined;
  reducedMotion: () => boolean;
  hidden: () => boolean;
  /* Loads what the page at `path` needs to render whole. */
  preload: (path: string) => Promise<unknown>;
  /* Runs `fn` and renders the updates it causes before returning
     (react-dom's `flushSync`), so the new page is in the DOM when the
     transition takes its second picture. */
  flush: (fn: () => void) => void;
  wait: (ms: number) => Promise<void>;
  /* Remembers where each page was scrolled (scroll-memory.ts): `leave`
     just before the path changes, `arrive` once the next page is drawn. */
  scroll?: {
    leave: () => void;
    arrive: (kind: "push" | "pop") => void;
    retag: () => void;
  };
};

/* What changed the history: a link or `navigate()` (push), a replace, or
   back and forward (pop). */
export type HistoryChange = "push" | "replace" | "pop";

export type LocationStore = {
  getSnapshot: () => string;
  subscribe: (listener: () => void) => () => void;
  /* Call on every history change: pushState, replaceState, popstate. */
  onChange: (kind?: HistoryChange) => void;
};

export function createLocationStore(env: LocationEnv): LocationStore {
  let path = env.read();
  const listeners = new Set<() => void>();

  const commit = (kind: HistoryChange) => {
    const next = env.read();
    if (next === path) return;
    path = next;
    env.flush(() => {
      for (const listener of listeners) listener();
    });
    /* In the DOM now, so the scroll lands on the new page, and inside the
       transition, so the new picture is taken where it lands. */
    env.scroll?.arrive(kind === "pop" ? "pop" : "push");
  };

  return {
    getSnapshot: () => path,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onChange(kind = "push") {
      if (kind === "replace") env.scroll?.retag();
      const next = env.read();
      if (next === path) return;
      env.scroll?.leave();
      if (!env.start || env.reducedMotion() || env.hidden()) {
        commit(kind);
        return;
      }
      env.start(async () => {
        /* A failed body is the page's to show (use-entry), not a reason to
           hold the navigation. */
        await Promise.race([env.preload(next).catch(() => {}), env.wait(PRELOAD_WAIT_MS)]);
        /* Reads the path again: a later navigation may have landed while
           this one waited, and the newest one wins. */
        commit(kind);
      });
    },
  };
}
