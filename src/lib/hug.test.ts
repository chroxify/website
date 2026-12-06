import { describe, expect, test } from "bun:test";
import { hugWidth } from "./hug";

describe("hugWidth", () => {
  test("a title on one line keeps its own box", () => {
    expect(hugWidth([{ top: 10, left: 0, right: 220 }])).toBeNull();
  });

  test("fragments of one line count as one line", () => {
    expect(
      hugWidth([
        { top: 10, left: 0, right: 80 },
        { top: 11, left: 80, right: 200 },
      ]),
    ).toBeNull();
  });

  test("a wrapped title hugs its widest line", () => {
    const rects = [
      { top: 10, left: 4, right: 240.2 },
      { top: 34, left: 4, right: 110 },
    ];
    expect(hugWidth(rects)).toBe(237);
  });

  test("the widest line wins even when it is the last", () => {
    expect(
      hugWidth([
        { top: 0, left: 0, right: 120 },
        { top: 24, left: 0, right: 180 },
      ]),
    ).toBe(180);
  });

  test("empty fragments are ignored", () => {
    expect(hugWidth([])).toBeNull();
    expect(
      hugWidth([
        { top: 0, left: 50, right: 50 },
        { top: 24, left: 0, right: 90 },
      ]),
    ).toBeNull();
  });
});
