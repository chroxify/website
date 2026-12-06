import type { MDXContent } from "mdx/types";
import { useEffect, useState } from "react";
import type { Heading } from "@/content/rehype-headings";
import { type LoadOutcome, loadOrRecover, recoverFromChunkError } from "@/lib/chunk-reload";

export type LoadedEntry = { default: MDXContent; headings: Heading[] };
type Loadable = { load: () => Promise<LoadedEntry> };

/* The body of a page as it stands: `entry` once its chunk is in, `failed`
   when the chunk could not be fetched and no reload is coming, `late`
   when it arrived after the page first drew, so the page can ease it in
   rather than have it pop. */
export type EntryState = { entry: LoadedEntry | null; failed: boolean; late: boolean };

/* Bodies already fetched, so going back to a page draws it at once. */
const loaded = new WeakMap<Loadable, LoadedEntry>();

/* Fetches a body ahead of its first render, so a prerendered page
   hydrates with the same markup the server wrote (main.tsx,
   entry-prerender.tsx) instead of a loading placeholder. Rejects when the
   chunk cannot be fetched; main.tsx decides what to do then. */
export async function preloadEntry(source: Loadable): Promise<void> {
  if (!loaded.has(source)) loaded.set(source, await source.load());
}

/* Loads a body on client navigation. A missing chunk (a deploy since the
   tab opened) reloads the page once, which brings fresh HTML and chunks;
   after that it reports `failed` so the page can offer a reload. */
export async function fetchEntry(
  source: Loadable,
  recover: () => boolean = recoverFromChunkError,
): Promise<LoadOutcome<LoadedEntry>> {
  const outcome = await loadOrRecover(source.load, recover);
  if (outcome.status === "ready") loaded.set(source, outcome.value);
  return outcome;
}

/* The body of a post, craft or case study: its MDX component and its
   headings. Null until its chunk arrives; a body seen before is there on
   the first render. */
export function useEntry(source: Loadable | undefined): EntryState {
  const [state, setState] = useState<EntryState>(() => ({
    entry: source ? (loaded.get(source) ?? null) : null,
    failed: false,
    late: false,
  }));
  useEffect(() => {
    if (!source) return;
    const known = loaded.get(source);
    if (known) {
      setState((now) => (now.entry === known ? now : { entry: known, failed: false, late: true }));
      return;
    }
    setState({ entry: null, failed: false, late: false });
    let live = true;
    fetchEntry(source).then((outcome) => {
      if (!live) return;
      if (outcome.status === "ready") setState({ entry: outcome.value, failed: false, late: true });
      else if (outcome.status === "failed") setState({ entry: null, failed: true, late: false });
    });
    return () => {
      live = false;
    };
  }, [source]);
  return state;
}
