/* Writes every page of the site as static HTML into the client build, so
   each post, craft and case study holds its text and head tags before any
   script runs, plus rss.xml and sitemap.xml. Runs after `vite build`:

     1. builds src/entry-prerender.tsx for Node (`--mode prerender`)
     2. renders each page from `pages` into the built index.html
     3. writes dist/client/<path>/index.html, 404.html, rss.xml, sitemap.xml

   Cloudflare serves /writing from writing/index.html (`html_handling:
   drop-trailing-slash` in wrangler.jsonc) and 404.html for any other path. */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { fillTemplate, inlineStylesheet } from "../src/lib/head.ts";

/* React stays external to the server bundle and reads NODE_ENV when it
   loads. Run without it, it loads its development build beside the
   production server renderer and every page fails, so it is set by the
   package scripts (`NODE_ENV=production bun scripts/prerender.ts`). */
if (process.env.NODE_ENV !== "production") {
  throw new Error("Run the prerender with NODE_ENV=production (see package.json)");
}

const root = join(import.meta.dirname, "..");
const client = join(root, "dist", "client");
const server = join(root, "dist", "prerender");

await build({
  root,
  mode: "prerender",
  logLevel: "warn",
  build: { ssr: "src/entry-prerender.tsx", outDir: server, emptyOutDir: true, copyPublicDir: false },
});

type Entry = typeof import("../src/entry-prerender.tsx");
const entry: Entry = await import(pathToFileURL(join(server, "entry-prerender.js")).href);
/* Every page carries the stylesheet inline (see inlineStylesheet); the
   file stays in assets/ for anything that still links it. */
const template = inlineStylesheet(readFileSync(join(client, "index.html"), "utf8"), (href) =>
  readFileSync(join(client, href.replace(/^\//, "")), "utf8"),
);

const write = (path: string, body: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
};

for (const page of entry.pages) {
  const markup = await entry.render(page.path);
  const file = page.path === "/" ? "index.html" : join(page.path.slice(1), "index.html");
  write(join(client, file), fillTemplate(template, page, markup));
}

/* An unknown path gets this with a 404 status; the client sees the path
   differs from the one it was rendered for and draws its own not-found
   page, naming the path the reader asked for. */
const notFound = { path: "/404", title: "Not found", description: "Nothing lives at this address.", noindex: true };
write(join(client, "404.html"), fillTemplate(template, notFound, await entry.render(notFound.path)));

for (const [path, body] of Object.entries(entry.feeds)) write(join(client, path.slice(1)), body);

rmSync(server, { recursive: true, force: true });
console.log(`prerendered ${entry.pages.length} pages, 404.html, rss.xml and sitemap.xml`);
