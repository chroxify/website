/* A page's code comes in chunks named by their content hash. After a new
   deploy the old chunks are gone, so a tab opened before it asks for a
   file that no longer exists and the import rejects. The fix is the page
   itself: loading it again fetches the new HTML, which names the new
   chunks. Each path gets one automatic reload a minute, so a chunk that
   is truly broken (or a network that is down) ends in a message with a
   Reload button instead of a loop. */

export type ReloadStore = Pick<Storage, "getItem" | "setItem">;

const KEY = "chunk-reload";
export const RELOAD_WINDOW_MS = 60_000;

/* True when `path` may reload now, and marks it so a second failure
   within the window does not reload again. A store that throws (storage
   blocked) never reloads: without the mark there is no loop guard. */
export function claimReload(path: string, store: ReloadStore, now: number): boolean {
  try {
    const last = readMark(store.getItem(KEY));
    if (last && last.path === path && typeof last.at === "number" && now - last.at < RELOAD_WINDOW_MS) return false;
    store.setItem(KEY, JSON.stringify({ path, at: now }));
    return true;
  } catch {
    return false;
  }
}

function readMark(raw: string | null): { path?: unknown; at?: unknown } | null {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    return value && typeof value === "object" ? (value as { path?: unknown; at?: unknown }) : null;
  } catch {
    return null;
  }
}

/* Reloads the current page once when a chunk failed. True when the page
   is about to reload, so the caller shows nothing new; false when the
   caller should tell the reader instead. */
export function recoverFromChunkError(): boolean {
  if (typeof window === "undefined") return false;
  let store: ReloadStore;
  try {
    store = window.sessionStorage;
  } catch {
    return false;
  }
  if (!claimReload(window.location.pathname, store, Date.now())) return false;
  window.location.reload();
  return true;
}

export type LoadOutcome<T> = { status: "ready"; value: T } | { status: "reloading" } | { status: "failed" };

/* Runs `load`; on failure, tries `recover` and says which way it went. */
export async function loadOrRecover<T>(load: () => Promise<T>, recover: () => boolean): Promise<LoadOutcome<T>> {
  try {
    return { status: "ready", value: await load() };
  } catch {
    return recover() ? { status: "reloading" } : { status: "failed" };
  }
}

/* Start-up for a prerendered page: load its body, then hydrate. When the
   body cannot load, either reload (fresh HTML, fresh chunks) or leave the
   prerendered HTML as it is: the reader still has the whole page to read,
   and its links work as plain links. Hydrating without the body would
   swap the text for a placeholder. */
export async function startPrerendered(options: {
  preload: () => Promise<void>;
  hydrate: () => void;
  recover: () => boolean;
}): Promise<"hydrated" | "reloading" | "static"> {
  const outcome = await loadOrRecover(options.preload, options.recover);
  if (outcome.status === "ready") {
    options.hydrate();
    return "hydrated";
  }
  return outcome.status === "reloading" ? "reloading" : "static";
}
