/* A draft's page (post, case study or craft) is a 404 everywhere, exactly
   like a page that does not exist. Only in dev does `?draft` open it, to
   preview while writing; a production build has no draft bodies at all. */
export function opensDraft(draft: boolean | undefined, dev: boolean, search: string): boolean {
  if (!draft) return true;
  return dev && new URLSearchParams(search).has("draft");
}

export function canOpen(meta: { draft?: boolean }): boolean {
  const search = typeof window === "undefined" ? "" : window.location.search;
  return opensDraft(meta.draft, import.meta.env.DEV, search);
}
