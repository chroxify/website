# website

My personal site, [chroxify.com](https://chroxify.com). Vite + React + TypeScript, served as static assets from a Cloudflare Worker.

`main` holds this year's site. Each earlier year is archived on a branch of its own (`2021`, `2023`, `2024`, `2025`, `2026`); those stay on Vercel, and nothing on `main` deploys them.

```sh
bun install
bun run dev          # local dev server (Vite + workerd)
bun run check-types  # TypeScript
bun run build        # type check, build to dist/, then prerender every page
bun run preview      # build, prerender and serve the production bundle locally
bun run deploy       # build, prerender and ship with wrangler (by hand; main deploys itself)
```

Routes: `/` (home), `/writing` and `/writing/<slug>` (posts in `content/posts`), `/crafts` and `/crafts/<slug>` (`content/crafts`), `/work/<slug>` (case studies in `content/work`). A post with `draft: true` is listed as an unlinked Soon row; its page opens only in dev.

After `vite build`, `scripts/prerender.ts` renders every page to `dist/client/<path>/index.html` with its own title, description and Open Graph tags, and writes `404.html`, `rss.xml`, `sitemap.xml` and `robots.txt`. The client hydrates a prerendered page in place. Cloudflare serves `/writing` from `writing/index.html` (`html_handling: "drop-trailing-slash"`) and `404.html` with a 404 status for any other path (`not_found_handling: "404-page"`), where the client router draws the not-found page.

## Deploy

Cloudflare Workers Builds deploys the Worker `website` (`wrangler.jsonc`) on every push to `main`. Its settings, under Workers & Pages → `website` → Settings → Build:

| Setting | Value |
| --- | --- |
| Git repository | `chroxify/website`, production branch `main` |
| Build command | `bun run build` |
| Deploy command | `bunx wrangler deploy` |
| Root directory | `/` |

Cloudflare finds `bun.lock` and installs with Bun. `bun run build` type checks, builds to `dist/` and prerenders every page; `wrangler deploy` uploads `dist/client` as assets with the Worker in `worker/index.ts`. Pull requests and other branches get preview builds only if that is turned on in the same settings.

Before `main` first holds this site, stop Vercel building it: in the Vercel project that serves chroxify.com, set Settings → Git → Ignored Build Step to the custom command `case "$VERCEL_GIT_COMMIT_REF" in 2021|2023|2024|2025|2026) exit 1;; *) exit 0;; esac` (exit 0 skips the build). Vercel then builds only the archive branches; `main` and every pull request branch, which now hold this Vite site, are skipped. Otherwise Vercel builds them as Next.js and fails (as it does on the pull request that moved this site here), or rebuilds `main` with a dead `/api/*` until the domain moves to Cloudflare.

The Worker reads two secrets (see [Worker](#worker)). Set them once in the dashboard under Settings → Variables and Secrets, or with `bunx wrangler secret put <NAME>`. The custom domain `chroxify.com` is attached under Settings → Domains & Routes.

## First load

- The prerender puts the built stylesheet inline in each page (`inlineStylesheet` in `src/lib/head.ts`), so the first paint does not wait behind the font and the script.
- Areal and Areal Mono ship as subsets of the glyphs the site uses. `bun run fonts` remakes them from the full files in `fonts/` (`scripts/fonts.ts`); a test fails when the site's text needs a glyph the subset left out. Until they load, an Arial and Menlo fallback with Areal's metrics (`src/styles/tokens.css`) keeps every line where Areal will set it.
- A page's largest image is marked `fetchPriority="high"`, and the prerender copies its preload ahead of the inline stylesheet (`hoistPriorityPreloads`), so it paints with the first frame. The Carousel and Folder photos are Unsplash's own files saved in `src/assets/photos`, served from the site instead of a second origin.
- Home ships with the site's own code; every other page is a chunk of its own (`src/pages/lazy.ts`), fetched before it hydrates, prerenders or is navigated to, and on hover, focus or touch of a link to it.

## Worker

`worker/index.ts` runs only for `/api/*` (`run_worker_first`); everything else is a static asset. `POST /api/visit` answers the last visitor for the footer and logs this visit to Tinybird (`visits` data source, `get_last_visit` pipe, as on the old site). `GET /api/stars` returns the GitHub star counts the project rows show, asked of GitHub at most once a day and cached by the Worker; a repository GitHub doesn't answer for keeps its written count.

Two secrets, both optional. Without `TINYBIRD_API_KEY` the footer just says "Berlin, Germany"; without `GITHUB_TOKEN` stars are fetched anonymously, under GitHub's 60-requests-an-hour limit per data centre:

```sh
bunx wrangler secret put TINYBIRD_API_KEY   # production
bunx wrangler secret put GITHUB_TOKEN       # production: a fine-grained token with no scopes is enough
echo 'TINYBIRD_API_KEY=…' > .dev.vars       # local dev, optional
bun test worker
```

## Design system

The tokens live in `src/styles/tokens.css`, mirrored as data in `src/lib/tokens.ts`.

- `src/styles/tokens.css`: colours (one `light-dark()` per token), type scale, radii, hairlines, easing and durations. Light and dark follow the system; `data-theme="light" | "dark"` on any element pins its subtree.
- `src/styles/global.css`: Tailwind 4 theme mapped onto the tokens (its default palette, radii and shadows are off), base and prose styles, reduced motion.
- `src/components/ui`: Button, TextLink, Chip, Kbd, Card, Divider, Code, Prose.
- `src/lib/motion.ts`: the easing and duration tokens for Motion, plus `TWEEN`, `SPRING` and `ENTER` presets. `motion.test.ts` keeps them equal to the CSS.
- `src/components/shader`: `Shader`, a WebGL2 canvas for one fragment shader, and the `GRAIN_GRADIENT` sample. It pauses offscreen and in hidden tabs, holds one frame under reduced motion, caps its pixel ratio at 1.5 and falls back to a CSS gradient of the same tokens without WebGL2.

```sh
bun test src/lib src/components   # design system tests
```
