import { describe, expect, spyOn, test } from "bun:test";
import { handleVisit, here, type Limiter, refuse } from "./visit";

type Call = { url: string; init?: RequestInit };

function fakeTinybird(pipe: { status?: number; body?: unknown } = {}) {
  const calls: Call[] = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.includes("/pipes/")) return new Response(JSON.stringify(pipe.body ?? {}), { status: pipe.status ?? 200 });
    return new Response("{}", { status: 202 });
  };
  return { calls, fetcher };
}

const SITE = "https://site.test";
const post = (headers: Record<string, string> = {}) =>
  new Request(`${SITE}/api/visit`, {
    method: "POST",
    headers: { origin: SITE, "sec-fetch-site": "same-origin", "x-visit": "1", "cf-connecting-ip": "203.0.113.7", ...headers },
  });

describe("POST /api/visit", () => {
  test("answers the last visitor, then logs this visit with its place", async () => {
    const { calls, fetcher } = fakeTinybird({ body: { data: [{ city: "Berlin", country: "DE", total_visits: 41 }] } });
    const pending: Promise<unknown>[] = [];
    const response = await handleVisit(post(), "tok", { city: "Paris", regionCode: "IDF", country: "FR" }, (w) => pending.push(w), fetcher);
    await Promise.all(pending);

    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ visitor: { city: "Berlin", country: "DE", visits: 41 }, you: null });
    expect(calls[0]!.url).toContain("/pipes/get_last_visit.json");
    expect(calls[0]!.url).not.toContain("tok");
    expect(new Headers(calls[0]!.init?.headers).get("authorization")).toBe("Bearer tok");
    expect(calls[1]!.url).toContain("/events?name=visits");
    expect(JSON.parse(String(calls[1]!.init?.body))).toMatchObject({ city: "Paris", country_region: "IDF", country: "FR" });
  });

  test("without a key answers no visitor and calls nothing", async () => {
    const { calls, fetcher } = fakeTinybird();
    const response = await handleVisit(post(), undefined, {}, () => {}, fetcher);
    expect(await response.json()).toEqual({ visitor: null, you: null });
    expect(calls).toEqual([]);
  });

  test("a failing pipe still logs the visit and answers no visitor", async () => {
    const { calls, fetcher } = fakeTinybird({ status: 500 });
    const pending: Promise<unknown>[] = [];
    const response = await handleVisit(post(), "tok", {}, (w) => pending.push(w), fetcher);
    await Promise.all(pending);
    expect(await response.json()).toEqual({ visitor: null, you: null });
    expect(JSON.parse(String(calls[1]!.init?.body))).toMatchObject({ city: "Unknown", country: "Unknown" });
  });

  test("refuses anything but POST, so a crawler's GET logs nothing", async () => {
    const { calls, fetcher } = fakeTinybird();
    const response = await handleVisit(new Request("https://site.test/api/visit"), "tok", {}, () => {}, fetcher);
    expect(response.status).toBe(405);
    expect(calls).toEqual([]);
  });

  test("a spoofed request logs nothing and reads nothing", async () => {
    const cases: [string, Request][] = [
      ["another site's origin", post({ origin: "https://evil.test" })],
      ["no origin", new Request(`${SITE}/api/visit`, { method: "POST", headers: { "x-visit": "1" } })],
      ["a cross-site fetch", post({ "sec-fetch-site": "cross-site" })],
      ["no x-visit header", post({ "x-visit": "" })],
    ];
    for (const [, request] of cases) {
      const { calls, fetcher } = fakeTinybird();
      const response = await handleVisit(request, "tok", {}, () => {}, fetcher);
      expect(response.status).toBe(403);
      expect(calls).toEqual([]);
    }
  });

  test("over the per-IP limit it answers 429 and logs nothing", async () => {
    const keys: string[] = [];
    const limiter: Limiter = { limit: async ({ key }) => (keys.push(key), { success: keys.length <= 1 }) };
    const { calls, fetcher } = fakeTinybird();
    const first = await handleVisit(post(), "tok", {}, () => {}, fetcher, limiter);
    expect(first.status).toBe(200);
    const before = calls.length;
    const second = await handleVisit(post(), "tok", {}, () => {}, fetcher, limiter);
    expect(second.status).toBe(429);
    expect(calls.length).toBe(before);
    expect(keys).toEqual(["203.0.113.7", "203.0.113.7"]);
  });

  test("a failing limiter lets the visit through rather than blanking the footer", async () => {
    const limiter: Limiter = { limit: async () => Promise.reject(new Error("down")) };
    const { fetcher } = fakeTinybird();
    const response = await handleVisit(post(), "tok", {}, () => {}, fetcher, limiter);
    expect(response.status).toBe(200);
  });
});

describe("failure logging", () => {
  test("a rejected event and a failing pipe each leave one named log line", async () => {
    const errors = spyOn(console, "error").mockImplementation(() => {});
    const fetcher = async (url: string) =>
      new Response("{}", { status: url.includes("/pipes/") ? 500 : 403 });
    const pending: Promise<unknown>[] = [];
    await handleVisit(post(), "tok", {}, (w) => pending.push(w), fetcher);
    await Promise.all(pending);
    expect(errors.mock.calls.map((call) => call[0])).toEqual(["visit-read-failed", "visit-log-failed"]);
    errors.mockRestore();
  });

  test("a network error while logging is caught and logged", async () => {
    const errors = spyOn(console, "error").mockImplementation(() => {});
    const fetcher = async (url: string) => {
      if (url.includes("/events")) throw new Error("offline");
      return new Response(JSON.stringify({ data: [] }));
    };
    const pending: Promise<unknown>[] = [];
    const response = await handleVisit(post(), "tok", {}, (w) => pending.push(w), fetcher);
    await Promise.all(pending);
    expect(response.status).toBe(200);
    expect(errors.mock.calls[0]?.[0]).toBe("visit-log-failed");
    errors.mockRestore();
  });
});

describe("refuse", () => {
  test("lets the page's own fetch through", () => {
    expect(refuse(post())).toBeNull();
  });
  test("accepts a same-origin request from a browser without Sec-Fetch-Site", () => {
    expect(refuse(new Request(`${SITE}/api/visit`, { method: "POST", headers: { origin: SITE, "x-visit": "1" } }))).toBeNull();
  });
  test("names each reason", () => {
    expect(refuse(new Request(`${SITE}/api/visit`))?.status).toBe(405);
    expect(refuse(post({ origin: "http://site.test" }))?.error).toBe("Wrong origin");
    expect(refuse(post({ "sec-fetch-site": "same-site" }))?.error).toBe("Not same-origin");
    expect(refuse(post({ "x-visit": "0" }))?.error).toBe("Missing header");
  });
});

describe("here", () => {
  test("reads Cloudflare's coordinates, rounded, with the city", () => {
    expect(here({ city: "Paris", latitude: "48.85661", longitude: "2.35222" })).toEqual({ city: "Paris", lat: 48.86, lon: 2.35 });
  });
  test("is nothing without coordinates or with nonsense", () => {
    expect(here({ city: "Paris" })).toBeNull();
    expect(here({ latitude: "abc", longitude: "2" })).toBeNull();
    expect(here({ latitude: "120", longitude: "2" })).toBeNull();
  });
});
