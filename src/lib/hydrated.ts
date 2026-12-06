import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/* False while the server renders and while the client hydrates, true
   after. For what only the reader's machine knows, such as the time: draw
   a placeholder first, so the prerendered HTML and the first client
   render agree, then the real value. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
