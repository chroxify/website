/* What kind of place a link goes to, which decides how it is drawn:
   - route: a page of this site, navigated by the router without a reload;
   - external: another site, opened in a new tab and marked with an arrow;
   - other: mailto:, tel:, an anchor on this page, a download, left to the
     browser as it is. */
export type HrefKind = "route" | "external" | "other";

export function hrefKind(href: string): HrefKind {
  if (/^(https?:)?\/\//i.test(href)) return "external";
  if (href.startsWith("/")) return "route";
  return "other";
}

/* The address in a mailto: link ("mailto:a@b.c?subject=x" gives "a@b.c"),
   or undefined for any other link. */
export function mailtoAddress(href: string): string | undefined {
  const match = /^mailto:([^?]+)/i.exec(href);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}
