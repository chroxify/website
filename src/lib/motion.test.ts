import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cssEase, DURATION, EASE, type EaseName, SPRING, sampleBezier, slowed, stagger, TWEEN } from "./motion";

const css = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const declaration = (name: string) => css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();

describe("motion tokens", () => {
  test("every curve matches its --ease-* in tokens.css", () => {
    for (const name of Object.keys(EASE) as EaseName[]) {
      const value = declaration(`--ease-${kebab(name)}`);
      expect(value?.replace(/\s+/g, "")).toBe(cssEase(name).replace(/\s+/g, ""));
    }
  });

  test("tokens.css declares no curve that motion.ts lacks", () => {
    const declared = [...css.matchAll(/--ease-([a-z-]+):/g)].map((match) => match[1]);
    const known = Object.keys(EASE).map(kebab);
    expect(declared.filter((name) => !known.includes(name ?? ""))).toEqual([]);
  });

  test("every duration matches its --duration-* in tokens.css", () => {
    for (const [name, seconds] of Object.entries(DURATION)) {
      expect(declaration(`--duration-${name}`)).toBe(`${Math.round(seconds * 1000)}ms`);
    }
    const declared = [...css.matchAll(/--duration-([a-z-]+):/g)].map((match) => match[1]);
    expect(declared.sort()).toEqual(Object.keys(DURATION).sort());
  });
});

describe("stagger", () => {
  test("steps by index and stops growing at the cap", () => {
    expect(stagger(0)).toBe(0);
    expect(stagger(2, 0.05)).toBeCloseTo(0.1);
    expect(stagger(50, 0.05, 4)).toBeCloseTo(0.2);
    expect(stagger(-3)).toBe(0);
  });
});

describe("sampleBezier", () => {
  test("pins the ends and clamps outside them", () => {
    expect(sampleBezier(EASE.out, 0)).toBe(0);
    expect(sampleBezier(EASE.out, 1)).toBe(1);
    expect(sampleBezier(EASE.out, -1)).toBe(0);
    expect(sampleBezier(EASE.out, 2)).toBe(1);
  });

  test("is the identity for a linear curve", () => {
    for (const x of [0.1, 0.25, 0.5, 0.9]) expect(sampleBezier([0, 0, 1, 1], x)).toBeCloseTo(x, 4);
  });

  test("matches known points of the CSS ease curve", () => {
    /* cubic-bezier(0.25, 0.1, 0.25, 1), the CSS `ease`, is ~0.8024 at x = 0.5. */
    expect(sampleBezier([0.25, 0.1, 0.25, 1], 0.5)).toBeCloseTo(0.8024, 3);
  });

  test("an ease-out is ahead of linear; an ease-in-out lags, then leads", () => {
    expect(sampleBezier(EASE.out, 0.3)).toBeGreaterThan(0.6);
    expect(sampleBezier(EASE.inOut, 0.2)).toBeLessThan(0.2);
    expect(sampleBezier(EASE.inOut, 0.8)).toBeGreaterThan(0.8);
  });
});

describe("slowed", () => {
  test("stretches a tween, a spring and a delay by the factor and keeps the rest", () => {
    expect(slowed({ duration: 0.2, ease: EASE.out, delay: 0.1 }, 4)).toEqual({
      duration: 0.8,
      ease: EASE.out,
      delay: 0.4,
    });
    expect(slowed(SPRING.smooth, 2)).toEqual({ type: "spring", visualDuration: 0.6, bounce: 0 });
  });

  test("leaves a transition alone at 1×", () => {
    expect(slowed(TWEEN.state, 1)).toEqual(TWEEN.state);
  });
});
