/* The site's pages as the prerender and the client both see them: the
   list to render at build time, and the body a path needs before it can
   hydrate. */
import { preloadEntry } from "@/components/article/use-entry";
import { crafts, findBySlug, posts, work } from "@/content/collections";
import { bodyFor, sitePages } from "@/lib/pages";
import { preloadPage } from "@/pages/lazy";

export const pages = sitePages({ posts, crafts, work });

/* Loads what the page at `path` needs to draw: its page chunk
   (pages/lazy.ts) and its MDX body, if it has one, side by side. */
export async function preloadPath(path: string): Promise<void> {
  await Promise.all([preloadPage(path), preloadBody(path)]);
}

async function preloadBody(path: string): Promise<void> {
  const body = bodyFor(path);
  if (!body) return;
  const list = { posts, crafts, work }[body.kind];
  const source = findBySlug(list as ReadonlyArray<(typeof list)[number]>, body.slug);
  if (source) await preloadEntry(source);
}

export { crafts, posts, work };
