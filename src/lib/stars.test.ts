import { expect, test } from "bun:test";
import { projects } from "@/content/home";
import { DAY_MS, STAR_REPOS, freshStored, parseStars } from "./stars";

test("keeps only known repositories with a sane count", () => {
  expect(parseStars({ "chroxify/haptic": 1712.4, "chroxify/feedbase": -3, "someone/else": 9, "chroxify/namegpt": "29" })).toEqual({
    "chroxify/haptic": 1712,
  });
  expect(parseStars(null)).toEqual({});
});

test("uses a stored answer for a day and no longer", () => {
  const raw = JSON.stringify({ at: 1000, stars: { "chroxify/haptic": 1800 } });
  expect(freshStored(raw, 1000 + DAY_MS - 1)).toEqual({ "chroxify/haptic": 1800 });
  expect(freshStored(raw, 1000 + DAY_MS + 1)).toBeNull();
  expect(freshStored("{broken", 0)).toBeNull();
  expect(freshStored(null, 0)).toBeNull();
});

test("every star badge names a repository the Worker looks up", () => {
  const repos = projects.flatMap((project) =>
    project.badges.flatMap((badge) => (typeof badge !== "string" && "stars" in badge ? [badge.repo] : [])),
  );
  expect(repos.length).toBeGreaterThan(0);
  for (const repo of repos) expect(STAR_REPOS).toContain(repo);
});
