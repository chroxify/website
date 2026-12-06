/* Every page but home, each loaded as a chunk of its own (lazy-page.tsx).
   app.tsx routes to them; routes.ts preloads the one a path needs before
   it hydrates, prerenders or is navigated to. */
import { lazyPage, type PageChunk, pageChunkFor } from "@/lib/lazy-page";

export const WritingIndexPage = lazyPage(() => import("./writing").then((m) => m.WritingIndexPage));
export const PostPage = lazyPage(() => import("./writing").then((m) => m.PostPage));
export const CraftsIndexPage = lazyPage(() => import("./craft").then((m) => m.CraftsIndexPage));
export const CraftPage = lazyPage(() => import("./craft").then((m) => m.CraftPage));
export const WorkPage = lazyPage(() => import("./work").then((m) => m.WorkPage));
export const TxtPage = lazyPage(() => import("./txt").then((m) => m.TxtPage));
export const NotFoundPage = lazyPage(() => import("./not-found").then((m) => m.NotFoundPage));

const chunks: Record<PageChunk, ReadonlyArray<{ preload: () => Promise<void> }>> = {
  writing: [WritingIndexPage, PostPage],
  crafts: [CraftsIndexPage, CraftPage],
  work: [WorkPage],
  txt: [TxtPage],
  notFound: [NotFoundPage],
};

/* Loads the page code `path` needs; nothing for the home page. */
export async function preloadPage(path: string): Promise<void> {
  const chunk = pageChunkFor(path);
  if (chunk) await Promise.all(chunks[chunk].map((page) => page.preload()));
}
