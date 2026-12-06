import { describe, expect, test } from "bun:test";
import {
  addFound,
  allFound,
  EGGS,
  eggsFor,
  GOODNIGHT,
  hintFor,
  isNight,
  isShake,
  KONAMI,
  KONAMI_GAP_MS,
  konamiStep,
  parseFound,
  sortEggs,
  touchKonamiStep,
  typed,
} from "./eggs";

test("every egg has a unique id, a name and a hint", () => {
  expect(new Set(EGGS.map((egg) => egg.id)).size).toBe(EGGS.length);
  for (const egg of EGGS) {
    expect(egg.name.length).toBeGreaterThan(0);
    expect(egg.hint.length).toBeGreaterThan(0);
  }
});

describe("parseFound", () => {
  test("keeps known ids once each", () => {
    expect(parseFound('["worn","worn","nope","hello"]')).toEqual(["worn", "hello"]);
  });
  test("survives nothing and garbage", () => {
    expect(parseFound(null)).toEqual([]);
    expect(parseFound("{")).toEqual([]);
    expect(parseFound('{"a":1}')).toEqual([]);
  });
});

test("addFound adds once and keeps the same list when already there", () => {
  const list = addFound([], "worn");
  expect(list).toEqual(["worn"]);
  expect(addFound(list, "worn")).toBe(list);
});

describe("typed", () => {
  test("finds a word at the end of what was typed, in any case", () => {
    let state = { buffer: "", word: null as string | null };
    for (const key of "xxHeLLo") state = typed(state.buffer, key, ["hello", "eggs"]);
    expect(state.word).toBe("hello");
    expect(state.buffer).toBe("");
  });
  test("ignores keys that are not letters and keeps the buffer short", () => {
    expect(typed("he", "Shift", ["hello"])).toEqual({ buffer: "he", word: null });
    expect(typed("abcdefgh", "i", ["eggs"]).buffer).toBe("fghi");
  });
  test("lights out answers to goodnight with or without a space, and to lights out", () => {
    for (const phrase of ["goodnight", "Good Night", "lights out"]) {
      let state = { buffer: "", word: null as string | null };
      for (const key of `x${phrase}`) state = typed(state.buffer, key, ["hello", "eggs", ...GOODNIGHT]);
      expect(GOODNIGHT).toContain(state.word ?? "");
    }
  });
});

test("the Konami code completes only in order, and a wrong key starts over", () => {
  let progress = 0;
  for (const key of KONAMI) progress = konamiStep(progress, key);
  expect(progress).toBe(KONAMI.length);
  expect(konamiStep(3, "x")).toBe(0);
  expect(konamiStep(3, "ArrowUp")).toBe(1);
  expect(konamiStep(8, "B")).toBe(9);
});

test("isNight covers 23:00 to 06:59 in Berlin", () => {
  expect(isNight(23)).toBe(true);
  expect(isNight(3)).toBe(true);
  expect(isNight(7)).toBe(false);
  expect(isNight(22)).toBe(false);
});

/* x positions sampled every `step` ms, the way a 120Hz pointer reports. */
const samples = (xs: number[], step = 8) => xs.map((x, index) => ({ t: index * step, x }));
const leg = (from: number, to: number, n = 10) => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n);

test("isShake counts a quick shake at a high pointer rate, many events per leg", () => {
  const shake = [0, ...leg(0, 60), ...leg(60, 0), ...leg(0, 60), ...leg(60, 0)];
  expect(isShake(samples(shake))).toBe(true);
});

test("isShake ignores a drift, a jitter and a shake slower than its window", () => {
  expect(isShake(samples([0, ...leg(0, 300, 40)]))).toBe(false);
  expect(isShake(samples([0, 4, 0, 4, 0, 4, 0, 4, 0, 4]))).toBe(false);
  const slow = [0, ...leg(0, 60), ...leg(60, 0), ...leg(0, 60), ...leg(60, 0)];
  expect(isShake(samples(slow, 40))).toBe(false);
  expect(isShake([])).toBe(false);
});

test("a phone counts only the eggs it can find, and finds them all without a keyboard", () => {
  const phone = eggsFor(true).map((egg) => egg.id);
  const ids: readonly string[] = phone;
  expect(phone.length).toBeLessThan(EGGS.length);
  for (const id of ["hello", "lights", "console", "grid", "print", "dodge"]) expect(ids).not.toContain(id);
  for (const id of ["konami", "slow", "spin", "worn", "screensaver", "zoom"]) expect(ids).toContain(id);
  expect(eggsFor(false).length).toBe(EGGS.length);
  expect(allFound(phone, true)).toBe(true);
  expect(allFound(phone, false)).toBe(false);
  expect(allFound(EGGS.map((egg) => egg.id), false)).toBe(true);
  expect(allFound(phone.slice(1), true)).toBe(false);
});

test("there are at least twenty eggs at launch, and a phone can still find most of them", () => {
  expect(EGGS.length).toBeGreaterThanOrEqual(20);
  expect(EGGS.some((egg) => egg.id === ("end" as string))).toBe(false);
  expect(eggsFor(true).length).toBeGreaterThanOrEqual(12);
});

describe("sortEggs", () => {
  test("puts the eggs still to find first and found ones last, each in order", () => {
    const list = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(sortEggs(list, ["a", "c"]).map((egg) => egg.id)).toEqual(["b", "d", "a", "c"]);
    expect(sortEggs(list, []).map((egg) => egg.id)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("touchKonamiStep", () => {
  const code = ["up", "up", "down", "down", "left", "right", "left", "right", "tap", "tap"] as const;
  test("swipes for the arrows and two taps for B A complete it", () => {
    let progress = 0;
    for (const gesture of code) progress = touchKonamiStep(progress, gesture, 300);
    expect(progress).toBe(KONAMI.length);
  });
  test("a tap before the arrows are done starts over", () => {
    expect(touchKonamiStep(4, "tap", 300)).toBe(0);
    expect(touchKonamiStep(0, "tap", 300)).toBe(0);
  });
  test("a long pause starts over, and an up swipe then counts as the first step", () => {
    expect(touchKonamiStep(6, "left", KONAMI_GAP_MS + 1)).toBe(0);
    expect(touchKonamiStep(6, "up", KONAMI_GAP_MS + 1)).toBe(1);
    expect(touchKonamiStep(6, "left", KONAMI_GAP_MS)).toBe(7);
  });
  test("a wrong swipe starts over", () => {
    expect(touchKonamiStep(2, "up", 300)).toBe(1);
    expect(touchKonamiStep(5, "down", 300)).toBe(0);
  });
});

test("hintFor says it the phone's way where the egg has one", () => {
  const worn = EGGS.find((egg) => egg.id === "worn");
  const brezel = EGGS.find((egg) => egg.id === "brezel");
  if (!worn || !brezel) throw new Error("missing eggs");
  expect(hintFor(worn, true)).toContain("tap");
  expect(hintFor(worn, false)).toContain("click");
  expect(hintFor(brezel, true)).toBe(brezel.hint);
  for (const egg of eggsFor(true)) expect(hintFor(egg, true)).not.toMatch(/\b(click|press Z|Shift|pointer)\b/i);
});
