import { describe, expect, test } from "bun:test";
import { blueprintBoxes, shorthand } from "./blueprint";

const none = { top: 0, right: 0, bottom: 0, left: 0 };

describe("blueprintBoxes", () => {
  test("splits a box into margin, border box and content", () => {
    const boxes = blueprintBoxes(
      { x: 100, y: 50, width: 200, height: 40 },
      { margin: { top: 8, right: 0, bottom: 8, left: 0 }, padding: { top: 4, right: 12, bottom: 4, left: 12 }, border: none },
      "a.row",
    );
    expect(boxes.margin).toEqual({ x: 100, y: 42, width: 200, height: 56 });
    expect(boxes.content).toEqual({ x: 112, y: 54, width: 176, height: 32 });
    expect(boxes.label).toBe("200 × 40 · padding 4 12 · margin 8 0");
  });

  test("leaves out spacing a box does not have", () => {
    const boxes = blueprintBoxes({ x: 0, y: 0, width: 10, height: 10 }, { margin: none, padding: none, border: none }, "p");
    expect(boxes.label).toBe("10 × 10");
    expect(boxes.content).toEqual({ x: 0, y: 0, width: 10, height: 10 });
  });
});

describe("shorthand", () => {
  test("writes sides the way CSS would", () => {
    expect(shorthand({ top: 8, right: 8, bottom: 8, left: 8 })).toBe("8");
    expect(shorthand({ top: 1, right: 2, bottom: 3, left: 4 })).toBe("1 2 3 4");
  });
});
