/* "typefit.chroxify.com", "github.com/chroxify/sherlock-web". */
export function domainOf(href: string): string {
  const url = new URL(href);
  const path = url.hostname === "github.com" ? url.pathname.replace(/\/+$/, "") : "";
  return url.hostname.replace(/^www\./, "") + path;
}
