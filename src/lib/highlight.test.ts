import { describe, expect, test } from "bun:test";
import { boxWithin, glideMs, pressScale } from "./highlight";

describe("boxWithin", () => {
  test("measures an item from the list's top left, keeping fractions", () => {
    const root = { left: 100, top: 40, width: 640, height: 400 };
    expect(boxWithin({ left: 112, top: 90.5, width: 616, height: 41.25 }, root)).toEqual({
      x: 12,
      y: 50.5,
      width: 616,
      height: 41.25,
    });
  });
});

describe("pressScale", () => {
  test("draws in by 1px across and 0.5px down, whatever the size", () => {
    expect(pressScale({ width: 200, height: 40 })).toBe("0.99 0.975");
    expect(pressScale({ width: 100, height: 20 })).toBe("0.98 0.95");
  });

  test("takes another inset, and leaves an empty box alone", () => {
    expect(pressScale({ width: 100, height: 100 }, { x: 5, y: 5 })).toBe("0.9 0.9");
    expect(pressScale({ width: 0, height: 0 })).toBe("1 1");
  });
});

describe("glideMs", () => {
  const row = (y: number) => ({ x: 0, y, width: 640, height: 32 });
  test("keeps the usual pace between rows of one size", () => {
    expect(glideMs(row(0), row(32))).toBeLessThan(230);
    expect(glideMs(null, row(0))).toBe(200);
  });
  test("slows down when the surface reshapes from a card to a row", () => {
    const card = { x: 0, y: 0, width: 640, height: 76 };
    const slow = glideMs(card, row(76));
    expect(slow).toBeGreaterThan(330);
    expect(slow).toBeLessThanOrEqual(350);
  });
});
