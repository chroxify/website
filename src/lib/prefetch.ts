/* A post, craft or case study draws its body from a chunk of its own.
   Fetched only on the click, the new page would open with an empty body
   for a beat. So the chunk is fetched the moment a link to it is pointed
   at, focused or touched: by the click it is usually in, and the page
   opens whole. Each path is fetched once; a failure is left for the page
   to handle when it is opened. */

/* The same-site path a link leads to, or null for anything else. */
export function intentPath(target: EventTarget | null, origin: string): string | null {
  if (!target || typeof (target as Element).closest !== "function") return null;
  const link = (target as Element).closest("a[href]") as HTMLAnchorElement | null;
  if (!link || link.target === "_blank") return null;
  try {
    const url = new URL(link.getAttribute("href") ?? "", origin);
    return url.origin === origin ? url.pathname : null;
  } catch {
    return null;
  }
}

export function prefetchOnIntent(
  root: Pick<Document, "addEventListener">,
  origin: string,
  prefetch: (path: string) => Promise<unknown>,
): void {
  const seen = new Set<string>();
  const onIntent = (event: Event) => {
    const path = intentPath(event.target, origin);
    if (!path || seen.has(path)) return;
    seen.add(path);
    prefetch(path).catch(() => seen.delete(path));
  };
  for (const type of ["pointerover", "focusin", "touchstart"]) {
    root.addEventListener(type, onIntent, { passive: true });
  }
}
