import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { Router } from "wouter";
import { App } from "@/app";
import { recoverFromChunkError, startPrerendered } from "@/lib/chunk-reload";
import { normalisePath } from "@/lib/head";
import { preventLinkDrag } from "@/lib/no-drag";
import { prefetchOnIntent } from "@/lib/prefetch";
import { useTransitionLocation } from "@/lib/use-transition-location";
import { warmImages } from "@/lib/warm-images";
import { preloadPath } from "@/routes";
import "@/styles/global.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

preventLinkDrag(document);
prefetchOnIntent(document, window.location.origin, preloadPath);
if (document.readyState === "complete") warmImages();
else window.addEventListener("load", () => warmImages(), { once: true });

/* Every navigation in the browser runs through the page transition
   (view-transition.ts); the prerender renders with wouter's own hook. */
const app = (
  <StrictMode>
    <Router hook={useTransitionLocation}>
      <App />
    </Router>
  </StrictMode>
);

/* A prerendered page (scripts/prerender.ts) carries the path it was
   rendered for. When that is the page the reader asked for, load its MDX
   body and hydrate the HTML in place. Anything else, such as dev, or the
   404 page served for an unknown path, renders fresh. When the body's
   chunk is gone (the site was deployed after this HTML was cached), the
   page reloads once for fresh HTML and chunks (the page's own code, from
   pages/lazy.ts, loads the same way); failing that, it stays the
   readable prerendered page rather than hydrating into a placeholder. */
const path = normalisePath(window.location.pathname);
if (root.dataset.path !== undefined && normalisePath(root.dataset.path) === path) {
  void startPrerendered({
    preload: () => preloadPath(path),
    hydrate: () => hydrateRoot(root, app),
    recover: recoverFromChunkError,
  });
} else {
  /* The page's chunk comes first, so the 404 page (or dev) draws whole
     rather than blank for a beat; a chunk that fails renders anyway and
     the page shows its own Reload message. */
  void preloadPath(path)
    .catch(() => {})
    .then(() => {
      root.replaceChildren();
      createRoot(root).render(app);
    });
}
