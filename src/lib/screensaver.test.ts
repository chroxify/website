import { describe, expect, test } from "bun:test";
import {
  blocksScroll,
  DRIFT,
  drift,
  IDLE_MS,
  idleFor,
  isSleepKey,
  READING_IDLE_MS,
  isIdle,
  launch,
  nextTint,
  RETURN_MS,
  showsOnReturn,
  swallowsClick,
  swallowsKeyUp,
  POWER_OFF_S,
  POWER_ON_S,
  power,
  TINTS,
  WAKE_GRACE_MS,
  wakes,
} from "./screensaver";

const size = { width: 100, height: 40 };
const area = { width: 500, height: 300 };

test("isIdle waits the whole stretch, and a clock going back is not idle", () => {
  expect(isIdle(0, IDLE_MS - 1)).toBe(false);
  expect(isIdle(0, IDLE_MS)).toBe(true);
  expect(isIdle(5000, 1000)).toBe(false);
});

describe("drift", () => {
  test("moves at its speed in open space", () => {
    const step = drift({ x: 100, y: 100, vx: DRIFT, vy: -DRIFT }, size, area, 0.5);
    expect(step.drifter.x).toBeCloseTo(100 + DRIFT / 2);
    expect(step.drifter.y).toBeCloseTo(100 - DRIFT / 2);
    expect(step.hitX || step.hitY || step.corner).toBe(false);
  });

  test("bounces off the right edge and reflects the overshoot", () => {
    const step = drift({ x: 395, y: 100, vx: 72, vy: 72 }, size, area, 0.25);
    expect(step.hitX).toBe(true);
    expect(step.drifter.vx).toBeLessThan(0);
    expect(step.drifter.x).toBeCloseTo(400 - (395 + 18 - 400));
    expect(step.corner).toBe(false);
  });

  test("hitting two edges together is a corner", () => {
    const step = drift({ x: 398, y: 258, vx: 72, vy: 72 }, size, area, 0.1);
    expect(step.hitX && step.hitY).toBe(true);
    expect(step.corner).toBe(true);
  });

  test("never leaves the area, even with a long frame", () => {
    const step = drift({ x: 10, y: 10, vx: -72, vy: -72 }, size, area, 5);
    expect(step.drifter.x).toBeGreaterThanOrEqual(0);
    expect(step.drifter.y).toBeGreaterThanOrEqual(0);
    expect(step.drifter.x).toBeLessThanOrEqual(400);
  });

  test("an area smaller than the name pins it to the top left", () => {
    const step = drift({ x: 0, y: 0, vx: 72, vy: 72 }, size, { width: 50, height: 20 }, 0.1);
    expect(step.drifter).toMatchObject({ x: 0, y: 0 });
  });
});

test("launch starts inside, at 45°", () => {
  const d = launch(size, area, () => 0.9);
  expect(d.x).toBeGreaterThan(0);
  expect(d.x).toBeLessThan(400);
  expect(Math.abs(d.vx)).toBe(Math.abs(d.vy));
});

test("the set opens through a bright line and folds back into one", () => {
  const off = power(true, 0);
  expect(off.y).toBeLessThan(0.01);
  expect(off.glow).toBeGreaterThan(3.9);
  const line = power(true, POWER_ON_S * 0.3);
  expect(line.x).toBeCloseTo(1, 1);
  expect(line.y).toBeLessThan(0.05);
  expect(power(true, POWER_ON_S)).toEqual({ x: 1, y: 1, glow: 1 });
  expect(power(false, 0)).toEqual({ x: 1, y: 1, glow: 1 });
  const folded = power(false, POWER_OFF_S * 0.5);
  expect(folded.y).toBeLessThan(0.01);
  expect(folded.x).toBeGreaterThan(0.9);
  expect(power(false, POWER_OFF_S).x).toBe(0);
});

test("nextTint cycles", () => {
  expect(nextTint(TINTS.length - 1)).toBe(0);
  expect(nextTint(0)).toBe(1);
});

test("coming back after a while shows it; a quick tab switch does not", () => {
  expect(showsOnReturn(RETURN_MS - 1)).toBe(false);
  expect(showsOnReturn(RETURN_MS)).toBe(true);
});

describe("wakes", () => {
  test("a click, a tap or any normal key wakes it, so the keyboard is never stuck", () => {
    expect(wakes("pointerdown")).toBe(true);
    expect(wakes("touchstart")).toBe(true);
    for (const key of ["Escape", "Tab", "Enter", " ", "ArrowDown", "a", "e"]) {
      expect(wakes("keydown", key)).toBe(true);
    }
  });
  test("moving, scrolling and a modifier held alone do not", () => {
    expect(wakes("pointermove")).toBe(false);
    expect(wakes("wheel")).toBe(false);
    expect(wakes("keyup", "Enter")).toBe(false);
    for (const key of ["Shift", "Control", "Alt", "Meta", "CapsLock", "Unidentified"]) {
      expect(wakes("keydown", key)).toBe(false);
    }
    expect(wakes("keydown")).toBe(false);
  });
});

test("swallowsKeyUp spends only the release of the key that woke it", () => {
  expect(swallowsKeyUp(" ", "keyup", " ")).toBe(true);
  expect(swallowsKeyUp("Enter", "keyup", "Enter")).toBe(true);
  expect(swallowsKeyUp(" ", "keyup", "Enter")).toBe(false);
  expect(swallowsKeyUp(" ", "keydown", " ")).toBe(false);
  expect(swallowsKeyUp(null, "keyup", " ")).toBe(false);
});

test("blocksScroll stops the wheel, a swipe and scrolling keys only", () => {
  expect(blocksScroll("wheel")).toBe(true);
  expect(blocksScroll("touchmove")).toBe(true);
  expect(blocksScroll("keydown", " ")).toBe(true);
  expect(blocksScroll("keydown", "PageDown")).toBe(true);
  expect(blocksScroll("keydown", "a")).toBe(false);
  expect(blocksScroll("pointermove")).toBe(false);
});

test("the click ending the waking press is held, later ones are not", () => {
  expect(swallowsClick(100)).toBe(true);
  expect(swallowsClick(WAKE_GRACE_MS + 1)).toBe(false);
  expect(swallowsClick(Number.POSITIVE_INFINITY)).toBe(false);
});

test("waits half a minute, or two on a page made for reading", () => {
  expect(idleFor("/")).toBe(IDLE_MS);
  expect(idleFor("/crafts/folder")).toBe(IDLE_MS);
  expect(idleFor("/writing")).toBe(IDLE_MS);
  expect(idleFor("/writing/rebuilding-my-portfolio")).toBe(READING_IDLE_MS);
  expect(idleFor("/work/flows")).toBe(READING_IDLE_MS);
  expect(IDLE_MS).toBe(30_000);
});

test("z puts it to sleep, but not with a modifier or inside a field", () => {
  expect(isSleepKey("z", false, false)).toBe(true);
  expect(isSleepKey("Z", false, false)).toBe(true);
  expect(isSleepKey("z", true, false)).toBe(false);
  expect(isSleepKey("z", false, true)).toBe(false);
  expect(isSleepKey("x", false, false)).toBe(false);
});
