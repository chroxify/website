import { describe, expect, test } from "bun:test";
import {
  columnShift,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_SLOP,
  isDoubleTap,
  isTouch,
  TOUCH_QUERY,
  isScroll,
  isTap,
  PRESS_MIN_MS,
  peekPlacement,
  releaseDelay,
  SWIPE_MS,
  swipeDirection,
  TAP_MS,
  TAP_SLOP,
  tapOnCardLink,
  travel,
} from "./touch";

describe("isScroll", () => {
  test("a finger that stays within the slop is still tapping", () => {
    expect(isScroll({ x: 0, y: 0 }, { x: 6, y: 7 })).toBe(false);
    expect(isScroll({ x: 0, y: 0 }, { x: TAP_SLOP, y: 0 })).toBe(false);
  });
  test("past the slop, in any direction, it is a scroll", () => {
    expect(isScroll({ x: 10, y: 10 }, { x: 10, y: 21 })).toBe(true);
    expect(isScroll({ x: 10, y: 10 }, { x: 2, y: 2 })).toBe(true);
  });
  test("measures straight-line travel", () => {
    expect(travel({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe("releaseDelay", () => {
  test("a lift before the press showed keeps it the whole minimum", () => {
    expect(releaseDelay(null, 500)).toBe(PRESS_MIN_MS);
  });
  test("a press already shown long enough lets go at once", () => {
    expect(releaseDelay(100, 100 + PRESS_MIN_MS + 50)).toBe(0);
  });
  test("a press shown briefly stays for the rest of the minimum", () => {
    expect(releaseDelay(100, 140)).toBe(PRESS_MIN_MS - 40);
  });
});

describe("peekPlacement", () => {
  const card = { width: 200, height: 150 };
  const viewport = { width: 390, height: 844 };
  test("sits centred above the finger", () => {
    const at = peekPlacement({ x: 195, y: 500 }, card, viewport);
    expect(at).toEqual({ x: 95, y: 500 - 28 - 150, below: false });
  });
  test("never leaves the viewport sideways", () => {
    expect(peekPlacement({ x: 10, y: 500 }, card, viewport).x).toBe(16);
    expect(peekPlacement({ x: 385, y: 500 }, card, viewport).x).toBe(390 - 16 - 200);
  });
  test("drops below the finger when there is no room above", () => {
    const at = peekPlacement({ x: 195, y: 120 }, card, viewport);
    expect(at.below).toBe(true);
    expect(at.y).toBe(120 + 28);
  });
  test("counts a sticky header as no room", () => {
    expect(peekPlacement({ x: 195, y: 230 }, card, viewport, { top: 80 }).below).toBe(true);
    expect(peekPlacement({ x: 195, y: 300 }, card, viewport, { top: 80 }).below).toBe(false);
  });
  test("below, it still stays above the bottom edge", () => {
    const at = peekPlacement({ x: 195, y: 100 }, card, { width: 390, height: 260 });
    expect(at.y).toBe(260 - 16 - 150);
  });
});

describe("columnShift", () => {
  const column = { left: 16, right: 374 };
  test("a card inside the column stays put", () => {
    expect(columnShift(40, 288, column)).toBe(0);
  });
  test("one past the right edge slides left by the overflow", () => {
    expect(columnShift(200, 288, column)).toBe(-(200 + 288 - 374));
  });
  test("one before the left edge slides right", () => {
    expect(columnShift(8, 288, column)).toBe(8);
  });
  test("a card wider than the room left slides only as far as the column's edge", () => {
    expect(columnShift(100, 400, column)).toBe(-84);
  });
});

describe("tapOnCardLink", () => {
  test("the first tap opens the card, the next follows the link", () => {
    expect(tapOnCardLink(false)).toBe("open");
    expect(tapOnCardLink(true)).toBe("follow");
  });
});

describe("isDoubleTap", () => {
  const first = { x: 100, y: 100, at: 1000 };
  test("a second tap soon after, in about the same place, is a double tap", () => {
    expect(isDoubleTap(first, { x: 110, y: 104, at: 1000 + DOUBLE_TAP_MS })).toBe(true);
  });
  test("too late, too far, or with no first tap, it is not", () => {
    expect(isDoubleTap(first, { x: 100, y: 100, at: 1001 + DOUBLE_TAP_MS })).toBe(false);
    expect(isDoubleTap(first, { x: 101 + DOUBLE_TAP_SLOP, y: 100, at: 1100 })).toBe(false);
    expect(isDoubleTap(null, first)).toBe(false);
  });
});

describe("isTouch", () => {
  test("asks the touch query, and is false where there is no matchMedia (the prerender)", () => {
    const real = globalThis.matchMedia;
    const asked: string[] = [];
    globalThis.matchMedia = ((query: string) => {
      asked.push(query);
      return { matches: true } as MediaQueryList;
    }) as typeof matchMedia;
    expect(isTouch()).toBe(true);
    expect(asked).toEqual([TOUCH_QUERY]);
    // @ts-expect-error: a prerender has no matchMedia at all
    globalThis.matchMedia = undefined;
    expect(isTouch()).toBe(false);
    globalThis.matchMedia = real;
  });
});

describe("swipeDirection", () => {
  const o = { x: 100, y: 300 };
  test("names a quick flick by the way the finger went", () => {
    expect(swipeDirection(o, { x: 100, y: 200 }, 150)).toBe("up");
    expect(swipeDirection(o, { x: 100, y: 380 }, 150)).toBe("down");
    expect(swipeDirection(o, { x: 30, y: 310 }, 150)).toBe("left");
    expect(swipeDirection(o, { x: 190, y: 290 }, 150)).toBe("right");
  });
  test("a short move, a slow drag or a diagonal is no swipe", () => {
    expect(swipeDirection(o, { x: 100, y: 270 }, 150)).toBeNull();
    expect(swipeDirection(o, { x: 100, y: 100 }, SWIPE_MS + 1)).toBeNull();
    expect(swipeDirection(o, { x: 180, y: 220 }, 150)).toBeNull();
  });
});

test("isTap: short and on the spot", () => {
  const o = { x: 10, y: 10 };
  expect(isTap(o, { x: 14, y: 12 }, 120)).toBe(true);
  expect(isTap(o, { x: 40, y: 10 }, 120)).toBe(false);
  expect(isTap(o, o, TAP_MS + 1)).toBe(false);
});
