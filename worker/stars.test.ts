import { expect, test } from "bun:test";
import { STAR_REPOS } from "../src/lib/stars";
import { handleStars, type StarCache } from "./stars";

const github = (missing: string[] = []) => async (url: string) => {
  const repo = url.replace("https://api.github.com/repos/", "");
  if (missing.includes(repo)) return new Response("nope", { status: 404 });
  return Response.json({ stargazers_count: repo.length });
};

const memoryCache = (): StarCache & { store: Map<string, Response> } => {
  const store = new Map<string, Response>();
  return {
    store,
    async match(key) {
      return store.get(key)?.clone();
    },
    async put(key, response) {
      store.set(key, response);
    },
  };
};

const request = new Request("https://example.com/api/stars");

test("answers every repository and keeps a full answer for a day", async () => {
  const cache = memoryCache();
  const pending: Promise<unknown>[] = [];
  const response = await handleStars(request, github(), cache, undefined, (work) => pending.push(work));
  await Promise.all(pending);
  const body = (await response.json()) as Record<string, number>;
  expect(Object.keys(body).sort()).toEqual([...STAR_REPOS].sort());
  expect(response.headers.get("cache-control")).toBe("public, max-age=86400");
  expect(cache.store.size).toBe(1);

  let asked = 0;
  const again = await handleStars(request, async () => (asked++, new Response()), cache, undefined, () => {});
  expect(asked).toBe(0);
  expect(await again.json()).toEqual(body);
});

test("leaves out what GitHub does not answer and does not cache it for long", async () => {
  const cache = memoryCache();
  const response = await handleStars(request, github(["chroxify/namegpt"]), cache, undefined, () => {});
  expect(Object.keys(await response.json())).not.toContain("chroxify/namegpt");
  expect(response.headers.get("cache-control")).toBe("public, max-age=300");
  expect(cache.store.size).toBe(0);
});

test("only answers GET", async () => {
  const response = await handleStars(new Request(request, { method: "POST" }), github(), undefined, undefined, () => {});
  expect(response.status).toBe(405);
});
