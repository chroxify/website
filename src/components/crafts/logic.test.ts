import { describe, expect, test } from "bun:test";
import { burst, carouselTile, filterJoin, isDoubleTap, ORDER_STEPS, orderProgress } from "./logic";

describe("carouselTile", () => {
  test("the focused tile sits in the middle and the others a step apart", () => {
    expect(carouselTile(1, 1, 160, true)).toEqual({ x: 0, y: 0 });
    expect(carouselTile(0, 1, 160, true)).toEqual({ x: -160, y: 0 });
    expect(carouselTile(2, 1, 160, true)).toEqual({ x: 160, y: 0 });
  });

  test("down puts the same distance on the other axis", () => {
    expect(carouselTile(2, 0, 160, false)).toEqual({ x: 0, y: 320 });
    expect(carouselTile(0, 2, 160, false)).toEqual({ x: 0, y: -320 });
  });
});

describe("filterJoin", () => {
  test("an inactive pill joins nothing, even between two active ones", () => {
    expect(filterJoin([true, false, true], 1)).toEqual({ before: false, after: false, first: false });
  });

  test("the first of a run joins forward only and is marked first", () => {
    expect(filterJoin([false, true, true], 1)).toEqual({ before: false, after: true, first: true });
  });

  test("a pill inside a run joins both ways, the last only backward", () => {
    expect(filterJoin([true, true, true], 1)).toEqual({ before: true, after: true, first: false });
    expect(filterJoin([true, true, true], 2)).toEqual({ before: true, after: false, first: false });
  });

  test("a lone active pill joins nothing", () => {
    expect(filterJoin([false, true, false], 1)).toEqual({ before: false, after: false, first: false });
  });
});

describe("isDoubleTap", () => {
  test("only a second tap inside the window counts", () => {
    expect(isDoubleTap(1000, 0)).toBe(false);
    expect(isDoubleTap(1250, 1000)).toBe(true);
    expect(isDoubleTap(1300, 1000)).toBe(false);
  });
});

describe("burst", () => {
  test("fans the emoji out evenly around the tap", () => {
    const pieces = burst(50, 60, 4, () => 0.5);
    expect(pieces.map((piece) => piece.drift)).toEqual([-54, -18, 18, 54]);
    expect(pieces.every((piece) => piece.x === 50 && piece.y === 60)).toBe(true);
  });

  test("lift and tilt stay in their ranges", () => {
    const low = burst(0, 0, 1, () => 0)[0];
    const high = burst(0, 0, 1, () => 0.999)[0];
    expect(low).toMatchObject({ lift: -10, tilt: -30 });
    expect(high?.lift).toBeLessThan(10);
    expect(high?.tilt).toBeLessThan(30);
  });
});

describe("orderProgress", () => {
  test("starts with the first step working", () => {
    expect(orderProgress(0)).toEqual({ lines: [{ label: "Stock", status: "Checking", done: false }], finished: false });
  });

  test("a step turns done, then the next one appears", () => {
    expect(orderProgress(1200).lines).toEqual([{ label: "Stock", status: "Available", done: true }]);
    expect(orderProgress(1700).lines.map((line) => line.status)).toEqual(["Available", "Processing"]);
  });

  test("finishes a moment after the last step is done", () => {
    const end = orderProgress(10_000);
    expect(end.lines).toHaveLength(ORDER_STEPS.length);
    expect(end.lines.every((line) => line.done)).toBe(true);
    expect(end.finished).toBe(true);
    expect(orderProgress(4300).finished).toBe(false);
  });
});
