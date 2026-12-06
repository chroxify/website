/* A page whose code lives in a chunk of its own, so the home page does not
   download it. Unlike React.lazy, it never suspends: a page loaded ahead
   of its first render (`preload`) draws on that render, so hydration and
   the prerender see the same markup and a navigation that waited for it
   (view-transition.ts) shows it whole. A Suspense boundary around a page
   would not do: React's static prerender outlines a large boundary behind
   a script that reveals it late, which hides the page and breaks its
   hydration. Rendered before its chunk is in, the page draws nothing until
   it arrives; a chunk that cannot be fetched reloads the page once
   (chunk-reload.ts) or, failing that, shows the Reload message. A reload
   that has not happened within RELOAD_GRACE_MS (blocked, or cancelled by
   the browser) shows the message too, so no path ends on a blank page. */
import { type ComponentType, useEffect, useReducer } from "react";
import { LoadFailed } from "@/components/ui/load-failed";
import { recoverFromChunkError } from "./chunk-reload";

export type LazyPage<P extends object> = ComponentType<P> & {
  /* Fetches the chunk once; rejects when it cannot be fetched, so the
     caller (main.tsx) can recover before hydrating. */
  preload: () => Promise<void>;
};

export const RELOAD_GRACE_MS = 4000;

export function lazyPage<P extends object>(
  load: () => Promise<ComponentType<P>>,
  recover: () => boolean = recoverFromChunkError,
  graceMs: number = RELOAD_GRACE_MS,
): LazyPage<P> {
  let Loaded: ComponentType<P> | undefined;
  let pending: Promise<void> | undefined;
  let failed = false;
  let settling: Promise<void> | undefined;

  const preload = () =>
    (pending ??= load().then(
      (component) => {
        Loaded = component;
      },
      (error: unknown) => {
        pending = undefined;
        throw error;
      },
    ));

  /* What a render waits on: never rejects. A reload on its way keeps the
     page empty for up to `graceMs`; otherwise, or after that, the page
     shows the message. */
  const settle = () =>
    (settling ??= preload().catch(async () => {
      if (recover()) await new Promise((resolve) => setTimeout(resolve, graceMs));
      failed = true;
    }));

  function Page(props: P) {
    const [, arrived] = useReducer((n: number) => n + 1, 0);
    useEffect(() => {
      if (Loaded || failed) return;
      let live = true;
      void settle().then(() => {
        if (live) arrived();
      });
      return () => {
        live = false;
      };
    }, []);
    if (Loaded) return <Loaded {...props} />;
    return failed ? <LoadFailed className="mt-10" /> : null;
  }
  return Object.assign(Page, { preload });
}

/* The chunk a path's page lives in: null for the home page, which ships
   with the site's own code, and "notFound" for any path no page claims. */
export type PageChunk = "writing" | "crafts" | "work" | "txt" | "notFound";

export function pageChunkFor(path: string): PageChunk | null {
  if (path === "/") return null;
  if (path === "/txt") return "txt";
  if (/^\/writing(\/[^/]+)?$/.test(path)) return "writing";
  if (/^\/crafts(\/[^/]+)?$/.test(path)) return "crafts";
  if (/^\/work\/[^/]+$/.test(path)) return "work";
  return "notFound";
}
