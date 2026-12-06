import { describe, expect, test } from "bun:test";
import type { Hobby } from "@/content/home";
import { hobbySeen, sayHiPath, skiSlope } from "./hobby";

test("the Hobbies egg needs all three hobbies, each counted once", () => {
  const seen = new Set<Hobby>();
  expect(hobbySeen("people", seen)).toBe(false);
  expect(hobbySeen("people", seen)).toBe(false);
  expect(hobbySeen("traveling", seen)).toBe(false);
  expect(hobbySeen("skiing", seen)).toBe(true);
});

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

test("the say hi arrow runs from under the end of the words up to just under the contacts", () => {
  const words = box(300, 600, 140, 20);
  const contacts = box(800, 40, 120, 28);
  const { line, head, text } = sayHiPath(words, contacts, 1280);
  expect(line.startsWith("M 416 623 ")).toBe(true);
  expect(line.endsWith("896 74")).toBe(true);
  /* The head's two wings meet at the arrow's end. */
  expect(head).toContain("L 896 74 L");
  /* With room, the words sit in the margin right of the contacts. */
  expect(text.anchor).toBe("start");
  expect(text.x).toBeGreaterThan(contacts.right);
});

test("on a narrow screen the arrow stays on screen and the words go under its end", () => {
  const { line, text } = sayHiPath(box(20, 600, 140, 20), box(260, 40, 100, 28), 390);
  const xs = [...line.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[1]));
  expect(Math.max(...xs)).toBeLessThanOrEqual(374);
  expect(text.anchor).toBe("end");
});

describe("skiSlope", () => {
  test("matches the drop of one letter over its width", () => {
    // six letters over 48px: 8px wide, 2px down each, about 14 degrees
    expect(skiSlope(48, 6)).toBeCloseTo(14.04, 1);
  });

  test("a narrower word is steeper, and an empty one is flat", () => {
    expect(skiSlope(30, 6)).toBeGreaterThan(skiSlope(48, 6));
    expect(skiSlope(0, 6)).toBe(0);
  });
});
