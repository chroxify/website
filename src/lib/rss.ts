/* rss.xml and sitemap.xml, written next to the prerendered pages. Pure,
   so the tests read them without a build. */
import { absoluteUrl, escapeHtml } from "./head";
import { pageTitle } from "./title";

/* What /writing and its feed say they hold. */
export const WRITING_DESCRIPTION =
  "Notes on interfaces, motion and the details in between, each with the live demos it talks about.";

export type FeedItem = { slug: string; title: string; description: string; date: string };

/* An ISO day as RFC 822, the date RSS readers expect, at noon UTC so no
   reader's time zone moves it to the day before. */
export function rfc822(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toUTCString();
}

/* The writing feed: every published post, newest first, as the list
   gives them. An empty list is still a valid, empty feed. */
export function rssXml(posts: readonly FeedItem[]): string {
  const items = posts.map((post) => {
    const url = absoluteUrl(`/writing/${post.slug}`);
    return [
      "    <item>",
      `      <title>${escapeHtml(post.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <description>${escapeHtml(post.description)}</description>`,
      "      <author>chroxify@gmail.com (Christo Todorov)</author>",
      `      <pubDate>${rfc822(post.date)}</pubDate>`,
      "    </item>",
    ].join("\n");
  });
  const latest = posts[0];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeHtml(pageTitle("Writing"))}</title>`,
    `    <link>${absoluteUrl("/writing")}</link>`,
    `    <description>${escapeHtml(WRITING_DESCRIPTION)}</description>`,
    "    <language>en</language>",
    `    <atom:link href="${absoluteUrl("/rss.xml")}" rel="self" type="application/rss+xml" />`,
    ...(latest ? [`    <lastBuildDate>${rfc822(latest.date)}</lastBuildDate>`] : []),
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

/* Every prerendered page, with its date when it has one. */
export function sitemapXml(pages: ReadonlyArray<{ path: string; date?: string }>): string {
  const urls = pages.map((page) =>
    [
      "  <url>",
      `    <loc>${escapeHtml(absoluteUrl(page.path))}</loc>`,
      ...(page.date ? [`    <lastmod>${page.date}</lastmod>`] : []),
      "  </url>",
    ].join("\n"),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}
