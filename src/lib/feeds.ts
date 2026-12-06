/* rss.xml, sitemap.xml and robots.txt from the site's content lists. The
   prerender writes them next to the built pages; in dev the `feeds`
   plugin in vite.config.ts serves the same text, so /rss.xml can be
   checked without a build. Drafts never appear, even in dev, where the
   lists hold them. */
import type { CraftMeta, PostMeta, WorkMeta } from "@/content/frontmatter";
import { sitePages } from "./pages";
import { rssXml, sitemapXml } from "./rss";

type Lists = {
  posts: ReadonlyArray<{ meta: PostMeta }>;
  crafts: ReadonlyArray<{ meta: CraftMeta }>;
  work: ReadonlyArray<{ meta: WorkMeta }>;
};

export const ROBOTS_TXT = "User-agent: *\nAllow: /\n\nSitemap: https://chroxify.com/sitemap.xml\n";

/* Each file by the path it is served at, its body the text to send. */
export function feedFiles({ posts, crafts, work }: Lists): Record<"/rss.xml" | "/sitemap.xml" | "/robots.txt", string> {
  const published = <T extends { meta: { draft?: boolean } }>(list: ReadonlyArray<T>) => list.filter(({ meta }) => !meta.draft);
  const lists = { posts: published(posts), crafts: published(crafts), work: published(work) };
  return {
    "/rss.xml": rssXml(lists.posts.map(({ meta }) => meta)),
    "/sitemap.xml": sitemapXml(sitePages(lists)),
    "/robots.txt": ROBOTS_TXT,
  };
}
