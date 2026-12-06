import { useSyncExternalStore } from "react";

/* Whether the page reads dark: the system scheme, unless the root pins
   one with `data-theme`. For pictures that come in a light and a dark
   take (the craft stills), so the one that matches the page is drawn. */
export function isDark(scheme: boolean, pinned: string | undefined): boolean {
  if (pinned === "dark") return true;
  if (pinned === "light") return false;
  return scheme;
}

const query = () => window.matchMedia("(prefers-color-scheme: dark)");
const read = () => isDark(query().matches, document.documentElement.dataset.theme);

function subscribe(listener: () => void) {
  const media = query();
  media.addEventListener("change", listener);
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    media.removeEventListener("change", listener);
    observer.disconnect();
  };
}

/* Light while prerendering and before hydration. */
export function useDark(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
