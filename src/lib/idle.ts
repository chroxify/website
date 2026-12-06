/* Runs `run` once the browser is idle, or after `timeout` ms at the latest,
   and returns a function that cancels it. For work that must not compete
   with the first paint, such as starting a decorative shader. Where
   requestIdleCallback is missing (Safari before 18), a plain timer of
   `fallbackDelay` ms stands in. */
export type IdleScope = {
  requestIdleCallback?: (run: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
  setTimeout: (run: () => void, ms: number) => number;
  clearTimeout: (handle: number) => void;
};

export function whenIdle(
  run: () => void,
  { timeout = 1500, fallbackDelay = 200 }: { timeout?: number; fallbackDelay?: number } = {},
  scope: IdleScope = globalThis as unknown as IdleScope,
): () => void {
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    run();
  };
  if (scope.requestIdleCallback && scope.cancelIdleCallback) {
    const handle = scope.requestIdleCallback(once, { timeout });
    return () => {
      done = true;
      scope.cancelIdleCallback?.(handle);
    };
  }
  const handle = scope.setTimeout(once, fallbackDelay);
  return () => {
    done = true;
    scope.clearTimeout(handle);
  };
}

/* Runs `run` once the page has finished loading and the browser is then
   idle, and returns a function that cancels it. For downloads that must not
   compete with the first paint at all, such as the hover card's stills. */
export type LoadScope = IdleScope & {
  document: { readyState: string };
  addEventListener: (type: "load", run: () => void, options?: { once: boolean }) => void;
  removeEventListener: (type: "load", run: () => void) => void;
};

export function whenLoadedAndIdle(
  run: () => void,
  options: { timeout?: number; fallbackDelay?: number } = {},
  scope: LoadScope = globalThis as unknown as LoadScope,
): () => void {
  let cancelIdle: (() => void) | null = null;
  const onLoad = () => {
    cancelIdle = whenIdle(run, options, scope);
  };
  if (scope.document.readyState === "complete") {
    onLoad();
  } else {
    scope.addEventListener("load", onLoad, { once: true });
  }
  return () => {
    scope.removeEventListener("load", onLoad);
    cancelIdle?.();
  };
}
