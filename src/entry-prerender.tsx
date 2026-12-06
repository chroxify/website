/* The server half of the prerender: renders one page to HTML. Built by
   scripts/prerender.ts as a Node bundle with the same plugins as the
   client (MDX, content, Tailwind), so markup and asset URLs match the
   client build exactly. Never shipped to the browser. */
import { StrictMode } from "react";
import { prerender } from "react-dom/static";
import { Router } from "wouter";
import { App } from "@/app";
import { feedFiles } from "@/lib/feeds";
import { crafts, pages, posts, preloadPath, work } from "@/routes";

/* rss.xml, sitemap.xml and robots.txt; build-only, so kept out of the client entry. */
const feeds = feedFiles({ posts, crafts, work });

export { feeds, pages, posts };

/* The markup of the page at `path`, with its MDX body already loaded and
   its page chunk (pages/lazy.ts) loaded and every Suspense boundary resolved, so the HTML
   holds the whole page and not a fallback. */
export async function render(path: string): Promise<string> {
  await preloadPath(path);
  const { prelude } = await prerender(
    <StrictMode>
      <Router ssrPath={path}>
        <App />
      </Router>
    </StrictMode>,
  );
  return new Response(prelude).text();
}
