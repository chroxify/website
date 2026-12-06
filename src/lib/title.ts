import { useEffect } from "react";

export const SITE_NAME = "Christo Todorov";

/* "Writing · Christo Todorov", or the name alone on the home page. */
export function pageTitle(page?: string): string {
  return page ? `${page} · ${SITE_NAME}` : SITE_NAME;
}

/* Sets the tab's title while a page is shown. */
export function useTitle(page?: string) {
  useEffect(() => {
    document.title = pageTitle(page);
  }, [page]);
}
