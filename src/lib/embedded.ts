/* Whether this page is a picture on the 404 page's TV (an iframe on the
   site itself). There it is only something to look at: it finds no Easter
   eggs and never falls asleep into the screensaver. */
export function onTv(scope: { self?: unknown; top?: unknown } | undefined = typeof window === "undefined" ? undefined : window): boolean {
  if (!scope) return false;
  try {
    return scope.self !== scope.top;
  } catch {
    return true;
  }
}

/* Whether this page load counts as a visit: never for a page on the TV,
   which would log a visit, overwrite the last visitor and spend the
   rate limit each time the channel changes. */
export function countsVisit(scope: Parameters<typeof onTv>[0] = typeof window === "undefined" ? undefined : window): boolean {
  return scope !== undefined && !onTv(scope);
}
