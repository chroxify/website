/* POST /api/visit: answers with the last visitor, then logs this visit,
   the way the old site's footer did, on the same Tinybird data source
   (`visits`) and pipe (`get_last_visit`). Without a TINYBIRD_API_KEY
   (local dev, a preview) it answers no visitor and logs nothing.

   Only the page's own script may count a visit (`refuse` below):
   - POST only, so a crawler's GET or a prefetch logs nothing;
   - the browser's Origin must be this site, and Sec-Fetch-Site, when the
     browser sends it, must say same-origin, so another site's page cannot
     count visits from its visitors' browsers;
   - the `x-visit: 1` header, which no form can set and which a cross-site
     fetch can only send after a preflight this Worker never answers;
   - at most VISITS_PER_MINUTE per IP (Workers rate limiting), so a script
     that fakes all of the above still adds only a trickle. */

export const VISIT_HEADER = "x-visit";

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/* Where Cloudflare places the request (`request.cf`). */
export type Place = { city?: string; regionCode?: string; country?: string; latitude?: string; longitude?: string };

/* Where this visitor is, roughly, for the footer's map card: Cloudflare's
   estimate of the city and its coordinates, never stored. */
export type Here = { city: string; lon: number; lat: number };
export function here(place: Place): Here | null {
  const lat = Number(place.latitude);
  const lon = Number(place.longitude);
  if (!place.latitude || !place.longitude || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { city: place.city ?? "", lon: Math.round(lon * 100) / 100, lat: Math.round(lat * 100) / 100 };
}

const TINYBIRD = "https://api.tinybird.co/v0";

export async function lastVisitor(token: string, fetcher: Fetch) {
  const response = await fetcher(`${TINYBIRD}/pipes/get_last_visit.json`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    console.error("visit-read-failed", response.status);
    return null;
  }
  const body = (await response.json()) as { data?: { city?: string; country?: string; total_visits?: number }[] };
  const row = body.data?.[0];
  if (!row || typeof row.total_visits !== "number") return null;
  return { city: row.city ?? "", country: row.country ?? "", visits: row.total_visits };
}

export function logVisit(token: string, place: Place, fetcher: Fetch, now = new Date()) {
  return fetcher(`${TINYBIRD}/events?name=visits`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      timestamp: now.toISOString(),
      country: place.country ?? "Unknown",
      country_region: place.regionCode ?? "Unknown",
      city: place.city ?? "Unknown",
    }),
  });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/* The Workers rate limiting binding (`ratelimits` in wrangler.jsonc). */
export type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };

/* Why a request may not count a visit, as its status and reason; null
   when it may. Pure, so every rule is tested without a Worker. */
export function refuse(request: Request): { status: number; error: string } | null {
  if (request.method !== "POST") return { status: 405, error: "Use POST" };
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return { status: 403, error: "Wrong origin" };
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return { status: 403, error: "Not same-origin" };
  if (request.headers.get(VISIT_HEADER) !== "1") return { status: 403, error: "Missing header" };
  return null;
}

export async function handleVisit(
  request: Request,
  token: string | undefined,
  place: Place,
  waitUntil: (work: Promise<unknown>) => void,
  fetcher: Fetch = fetch,
  limiter?: Limiter,
): Promise<Response> {
  const refusal = refuse(request);
  if (refusal) return json({ error: refusal.error }, refusal.status);
  if (limiter) {
    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    const { success } = await limiter.limit({ key: ip }).catch(() => ({ success: true }));
    if (!success) return json({ error: "Too many visits" }, 429);
  }
  const you = here(place);
  if (!token) return json({ visitor: null, you });
  /* Failures stay out of the answer (the footer just shows less) but go
     to the Worker's logs as `visit-read-failed` and `visit-log-failed`,
     which the post-merge watchdog counts. */
  const visitor = await lastVisitor(token, fetcher).catch((error: unknown) => {
    console.error("visit-read-failed", String(error));
    return null;
  });
  waitUntil(
    logVisit(token, place, fetcher)
      .then((response) => {
        if (!response.ok) console.error("visit-log-failed", response.status);
      })
      .catch((error: unknown) => console.error("visit-log-failed", String(error))),
  );
  return json({ visitor, you });
}
