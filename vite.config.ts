import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import mdx from "@mdx-js/rollup";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { MDX_OPTIONS } from "./src/content/mdx-options.ts";
import { content } from "./src/content/vite-plugin.ts";

/* `--mode prerender` is the Node build of src/entry-prerender.tsx that
   scripts/prerender.ts runs after the client build: the same plugins, so
   the markup and asset URLs match, without the Cloudflare plugin, which
   would build it as a Worker. */
/* In dev there is no prerender, so rss.xml, sitemap.xml and robots.txt
   would fall through to the app's 404 page. This serves them from the
   same `feedFiles` the prerender writes (src/lib/feeds.ts), drafts left
   out, before the Cloudflare plugin sees the request. */
function feeds(): Plugin {
  return {
    name: "site:feeds",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split("?")[0];
        if (path !== "/rss.xml" && path !== "/sitemap.xml" && path !== "/robots.txt") return next();
        try {
          const { feeds } = (await server.ssrLoadModule("/src/entry-prerender.tsx")) as typeof import("./src/entry-prerender.tsx");
          const type = path === "/robots.txt" ? "text/plain" : path === "/rss.xml" ? "application/rss+xml" : "application/xml";
          res.setHeader("content-type", `${type}; charset=utf-8`);
          res.end(feeds[path]);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

export default defineConfig(({ command, mode, isPreview }) => ({
  plugins: [
    /* MDX compiles to JSX before React's plugin sees it, so posts get Fast Refresh too. */
    { enforce: "pre", ...mdx(MDX_OPTIONS) },
    content(),
    mode === "prerender" ? null : feeds(),
    react({ include: /\.(mdx|jsx|tsx|ts|js)$/ }),
    tailwindcss(),
    mode === "prerender"
      ? null
      : cloudflare({
          /* Built, every page is a prerendered file and any other path is
             a 404 (wrangler.jsonc). In dev there are no files, so every
             path serves index.html and the client router draws it. The
             plugin merges this into wrangler.jsonc's assets. */
          config:
            command === "serve" && !isPreview
              ? { assets: { not_found_handling: "single-page-application" } }
              : undefined,
        }),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
}));
