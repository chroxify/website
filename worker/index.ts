import { handleStars, type StarCache } from "./stars";
import { handleVisit, type Limiter, type Place } from "./visit";

/* The site's Worker. Static assets are served before it runs; it only
   sees /api/* (`run_worker_first` in wrangler.jsonc). */
type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  TINYBIRD_API_KEY?: string;
  GITHUB_TOKEN?: string;
  VISIT_LIMIT?: Limiter;
};
type Context = { waitUntil(work: Promise<unknown>): void };

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/visit") {
      const place = ((request as Request & { cf?: Place }).cf ?? {}) as Place;
      return handleVisit(request, env.TINYBIRD_API_KEY, place, (work) => ctx.waitUntil(work), fetch, env.VISIT_LIMIT);
    }
    if (pathname === "/api/stars") {
      const cache = (globalThis as { caches?: { default?: StarCache } }).caches?.default;
      return handleStars(request, fetch, cache, env.GITHUB_TOKEN, (work) => ctx.waitUntil(work));
    }
    if (pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
