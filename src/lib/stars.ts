import { useEffect, useState } from "react";

/* Live GitHub stars for the project cards. The numbers written in
   src/content/home.ts are what the page renders first (and what the
   prerendered HTML holds), so a card never waits on a skeleton; once
   /api/stars answers, newer counts replace them in place. The Worker
   (worker/stars.ts) asks GitHub at most once a day and caches the answer;
   the browser keeps it for the day too, so a visit asks at most once. */

/* The repositories the Worker will look up, and nothing else. */
export const STAR_REPOS = ["chroxify/haptic", "chroxify/feedbase", "chroxify/supafork", "chroxify/namegpt"] as const;
export type StarRepo = (typeof STAR_REPOS)[number];
export type Stars = Partial<Record<StarRepo, number>>;

export const STARS_URL = "/api/stars";
const STORE_KEY = "stars:v1";
export const DAY_MS = 24 * 60 * 60 * 1000;

/* Keeps only known repositories with a whole, non-negative count. */
export function parseStars(value: unknown): Stars {
  if (!value || typeof value !== "object") return {};
  const out: Stars = {};
  for (const repo of STAR_REPOS) {
    const count = (value as Record<string, unknown>)[repo];
    if (typeof count === "number" && Number.isFinite(count) && count >= 0) out[repo] = Math.floor(count);
  }
  return out;
}

/* A stored answer, if it is from the last day. */
export function freshStored(raw: string | null, now: number): Stars | null {
  if (!raw) return null;
  try {
    const { at, stars } = JSON.parse(raw) as { at?: unknown; stars?: unknown };
    if (typeof at !== "number" || now - at > DAY_MS || now < at) return null;
    return parseStars(stars);
  } catch {
    return null;
  }
}

let memo: Promise<Stars> | null = null;

function loadStars(): Promise<Stars> {
  memo ??= (async () => {
    const stored = freshStored(localStorage.getItem(STORE_KEY), Date.now());
    if (stored) return stored;
    const response = await fetch(STARS_URL);
    if (!response.ok) return {};
    const stars = parseStars(await response.json());
    localStorage.setItem(STORE_KEY, JSON.stringify({ at: Date.now(), stars }));
    return stars;
  })().catch(() => ({}));
  return memo;
}

/* The live counts, empty until they arrive (and if they never do). */
export function useStars(): Stars {
  const [stars, setStars] = useState<Stars>({});
  useEffect(() => {
    let live = true;
    void loadStars().then((next) => live && setStars(next));
    return () => {
      live = false;
    };
  }, []);
  return stars;
}
