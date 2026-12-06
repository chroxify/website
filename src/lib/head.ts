/* The <head> of a prerendered page: its title, description, canonical
   link and Open Graph and Twitter tags, written into the built index.html
   so a crawler or a link preview reads them before any script runs. A
   published post has its own card (`/og/<slug>.png`, drawn from
   scripts/og-post.html); every other page shares `/og.png`. Pure, so the
   tests read it. */
import { pageTitle } from "./title";

export const SITE_URL = "https://chroxify.com";
export const SITE_DESCRIPTION = "Design Engineer based in Berlin, Germany.";
export const OG_IMAGE = "/og.png";
export const OG_IMAGE_ALT = "Christo Todorov, Design Engineer";

export type PageHead = {
  /* The page's path, "/" or "/writing/a-post", without a trailing slash. */
  path: string;
  /* The page's own title; the home page has none and shows the name alone. */
  title?: string;
  description?: string;
  /* "article" for a post, craft or case study; "website" for the rest. */
  type?: "website" | "article";
  /* An article's ISO day, for `article:published_time`. */
  date?: string;
  /* The page's own Open Graph card, a path such as "/og/a-post.png", and
     what it shows; without one the page uses the site's card. */
  image?: string;
  imageAlt?: string;
  /* A page no one should land on from a search (the 404): told not to be
     indexed, and given no canonical address, since it has none. */
  noindex?: boolean;
  /* Schema.org data for search, written as one JSON-LD script. */
  jsonLd?: Record<string, unknown>;
};

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/* Text made safe inside an attribute or an element. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

/* The page's full address: "https://chroxify.com/writing/a-post". */
export function absoluteUrl(path: string): string {
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

/* Every tag the page's <head> needs, one per line. */
export function headTags(page: PageHead): string {
  const title = pageTitle(page.title);
  const description = page.description ?? SITE_DESCRIPTION;
  const url = absoluteUrl(page.path);
  const image = absoluteUrl(page.image ?? OG_IMAGE);
  const imageAlt = page.image ? (page.imageAlt ?? page.title ?? OG_IMAGE_ALT) : OG_IMAGE_ALT;
  const tags: Array<[string, string, string]> = [
    ["name", "description", description],
    ["property", "og:type", page.type ?? "website"],
    ["property", "og:site_name", pageTitle()],
    ["property", "og:title", page.title ?? pageTitle()],
    ["property", "og:description", description],
    ...(page.noindex ? [] : ([["property", "og:url", url]] as Array<[string, string, string]>)),
    ["property", "og:locale", "en_US"],
    ["property", "og:image", image],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["property", "og:image:alt", imageAlt],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:site", "@chroxify"],
    ["name", "twitter:creator", "@chroxify"],
    ["name", "twitter:title", page.title ?? pageTitle()],
    ["name", "twitter:description", description],
    ["name", "twitter:image", image],
    ["name", "twitter:image:alt", imageAlt],
  ];
  if (page.type === "article" && page.date)
    tags.push(["property", "article:published_time", page.date]);
  if (page.noindex) tags.unshift(["name", "robots", "noindex"]);
  return [
    `<title>${escapeHtml(title)}</title>`,
    ...(page.noindex ? [] : [`<link rel="canonical" href="${escapeHtml(url)}" />`]),
    ...tags.map(([key, name, value]) => `<meta ${key}="${name}" content="${escapeHtml(value)}" />`),
    ...(page.jsonLd
      ? [`<script type="application/ld+json">${jsonLdText(page.jsonLd)}</script>`]
      : []),
  ].join("\n    ");
}

/* JSON for a <script> element: "<" escaped so no text in it can close
   the script early. */
export function jsonLdText(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/* The built index.html with one page in it: its head tags in place of the
   template's title and description, and its rendered markup inside #root,
   marked with the path it was rendered for so the client hydrates only
   that page (main.tsx). Throws when the template lost a marker it needs,
   so a changed index.html fails the build instead of shipping bare pages. */
export function fillTemplate(template: string, page: PageHead, markup: string): string {
  const title = /<title>[\s\S]*?<\/title>/;
  const description = /\s*<meta name="description"[^>]*>/;
  const root = '<div id="root"></div>';
  if (!title.test(template) || !template.includes(root)) {
    throw new Error(
      'index.html needs a <title> and an empty <div id="root"></div> to prerender into',
    );
  }
  const filled = template
    .replace(description, "")
    .replace(title, () => headTags(page))
    .replace(root, () => `<div id="root" data-path="${escapeHtml(page.path)}">${markup}</div>`);
  return hoistPriorityPreloads(filled, markup);
}

/* React writes a preload for every image at the top of the page's markup,
   which sits after the inline stylesheet (see inlineStylesheet), so the
   browser finds them only once that is read. A page's largest image, the
   one marked fetchPriority="high", is copied to the top of the head as
   well, ahead of the stylesheet, so it starts with the font and the
   script and paints with the first frame. The copy in the body stays:
   React owns it, and the browser fetches the image once. */
export function hoistPriorityPreloads(html: string, markup: string): string {
  const links = [...markup.matchAll(/<link\b[^>]*\brel="preload"[^>]*\bas="image"[^>]*>/g)]
    .map((match) => match[0])
    .filter((link) => /\bfetchpriority="high"/i.test(link));
  if (links.length === 0) return html;
  const at = html.search(/<style\b|<\/head>/);
  if (at < 0) return html;
  return html.slice(0, at) + links.join("") + html.slice(at);
}

/* The built index.html with its one stylesheet link swapped for the
   stylesheet itself in a <style> tag, so a page paints from its own HTML
   instead of waiting for a second request that shares a slow connection
   with the font and the script. `read` gets the file a link points at.
   Throws when the template holds no stylesheet link or more than one, or
   when the CSS would close the tag early, so a changed build fails loudly
   instead of shipping unstyled pages. */
export function inlineStylesheet(template: string, read: (href: string) => string): string {
  const links = [...template.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)];
  if (links.length !== 1) {
    throw new Error(
      `index.html needs exactly one stylesheet link to inline, found ${links.length}`,
    );
  }
  const link = links[0]![0];
  const href = /\bhref="([^"]+)"/.exec(link)?.[1];
  if (!href) throw new Error(`The stylesheet link has no href: ${link}`);
  const css = read(href);
  if (/<\/style/i.test(css))
    throw new Error(`${href} holds "</style", which would end the inline tag early`);
  return template.replace(link, () => `<style>${css}</style>`);
}

/* The path a page answers at, as main.tsx compares it: no trailing slash
   but on the root, so "/writing/" and "/writing" are one page. */
export function normalisePath(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}
