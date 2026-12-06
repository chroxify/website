import { DAY_MS, STAR_REPOS, type Stars } from "../src/lib/stars";

/* GET /api/stars: the star count of each repository in STAR_REPOS, as
   `{ "owner/name": count }`. GitHub is asked at most once a day per data
   centre: the answer sits in the Worker's cache for a day, and browsers
   and Cloudflare's edge may keep it for a day too. A repository GitHub
   does not answer for is left out, and the page keeps its written count.
   GITHUB_TOKEN, when set, lifts GitHub's anonymous rate limit. */

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type StarCache = {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
};

const MAX_AGE = DAY_MS / 1000;

export async function fetchStars(get: Fetch, token?: string): Promise<Stars> {
  const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "personal-site-stars" };
  if (token) headers.authorization = `Bearer ${token}`;
  const counts = await Promise.all(
    STAR_REPOS.map(async (repo) => {
      try {
        const response = await get(`https://api.github.com/repos/${repo}`, { headers });
        if (!response.ok) return null;
        const { stargazers_count: count } = (await response.json()) as { stargazers_count?: unknown };
        return typeof count === "number" ? ([repo, count] as const) : null;
      } catch {
        return null;
      }
    }),
  );
  return Object.fromEntries(counts.filter((entry) => entry !== null)) as Stars;
}

export async function handleStars(
  request: Request,
  get: Fetch,
  cache: StarCache | undefined,
  token: string | undefined,
  later: (work: Promise<unknown>) => void,
): Promise<Response> {
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: { allow: "GET" } });
  const key = new URL("/api/stars", request.url).toString();
  const hit = await cache?.match(key);
  if (hit) return hit;
  const stars = await fetchStars(get, token);
  const complete = Object.keys(stars).length === STAR_REPOS.length;
  /* Only a full answer is kept for the day; a partial one is retried soon. */
  const age = complete ? MAX_AGE : 300;
  const response = new Response(JSON.stringify(stars), {
    headers: { "content-type": "application/json", "cache-control": `public, max-age=${age}` },
  });
  if (cache && complete) later(cache.put(key, response.clone()));
  return response;
}
