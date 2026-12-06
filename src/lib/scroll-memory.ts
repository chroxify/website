/* Where each page was scrolled to, so back and forward return to it.

   The browser restores scroll by itself only when the page is already
   there at the moment it moves through history. Here the next page is
   drawn a little later, inside a view transition (view-transition.ts), so
   the browser's restore lands on the old page and is lost: the site takes
   the job over (`history.scrollRestoration = "manual"`).

   Every history entry gets an id in its state. Just before the path
   changes, the position of the entry being left is saved under its id;
   once the next page is in the DOM, a new entry (a link) starts at the
   top and an entry we come back to returns to where it was left. The
   positions also live in sessionStorage, and the page saves its own on
   `pagehide`, so a reload lands where it was (`resume`). */

export type HistoryLike = {
  readonly state: unknown;
  replaceState: (data: unknown, unused: string) => void;
};

export type ScrollEnv = {
  history: HistoryLike;
  scrollY: () => number;
  scrollTo: (y: number) => void;
  storage?: Pick<Storage, "getItem" | "setItem">;
};

const STORAGE_KEY = "scroll-memory";
/* Keeps sessionStorage small on a long visit: the oldest entries go first. */
export const MAX_ENTRIES = 50;

type State = Record<string, unknown> & { scrollId?: string };

function idOf(state: unknown): string | undefined {
  if (!state || typeof state !== "object") return undefined;
  const id = (state as State).scrollId;
  return typeof id === "string" ? id : undefined;
}

export function createScrollMemory(env: ScrollEnv) {
  const positions = new Map<string, number>(read(env.storage));
  let counter = 0;
  const fresh = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

  /* Gives the entry the browser is on an id, keeping any state it has. */
  const tag = (id: string) => {
    const state = env.history.state;
    const base = state && typeof state === "object" ? (state as State) : {};
    env.history.replaceState({ ...base, scrollId: id }, "");
  };

  let current = idOf(env.history.state) ?? fresh();
  if (!idOf(env.history.state)) tag(current);

  const save = () => {
    positions.set(current, env.scrollY());
    while (positions.size > MAX_ENTRIES) {
      const oldest = positions.keys().next().value;
      if (oldest === undefined) break;
      positions.delete(oldest);
    }
    write(env.storage, positions);
  };

  return {
    /* The page is about to change: remember where the one we leave was. */
    leave() {
      save();
    },
    /* The next page is in the DOM. A pop (back, forward) returns to the
       entry's saved place; anything else is a new entry, at the top. */
    arrive(kind: "push" | "pop") {
      const known = idOf(env.history.state);
      if (kind === "pop" && known !== undefined) {
        current = known;
        env.scrollTo(positions.get(known) ?? 0);
        return;
      }
      current = known ?? fresh();
      if (known === undefined) tag(current);
      env.scrollTo(0);
    },
    /* The page loaded (a reload, or a return from another site): where
       this entry was left, if it was. A #hash belongs to the browser,
       which scrolls to its section. The caller scrolls once the page is
       tall enough to get there. */
    resumeTarget(hash = ""): number | undefined {
      if (hash) return undefined;
      return positions.get(current);
    },
    /* A replaceState that dropped our id (a router writing its own state)
       gets the same entry's id back. */
    retag() {
      if (idOf(env.history.state) !== current) tag(current);
    },
    get current() {
      return current;
    },
    positionOf(id: string) {
      return positions.get(id);
    },
  };
}

export type ScrollMemory = ReturnType<typeof createScrollMemory>;

function read(storage: ScrollEnv["storage"]): [string, number][] {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is [string, number] =>
        Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && Number.isFinite(entry[1]),
    );
  } catch {
    return [];
  }
}

function write(storage: ScrollEnv["storage"], positions: Map<string, number>) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify([...positions]));
  } catch {
    /* Storage full or blocked: the positions last this page load only. */
  }
}
