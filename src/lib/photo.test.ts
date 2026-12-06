import { describe, expect, test } from "bun:test";
import { canWaveAgain, clickPhoto, photoClicks, subscribePhoto, WAVE_REPEAT_MS, WAVES_BEFORE_WEAR, WEAR_STEPS, wearAfter, wornMask, wornOutline } from "./photo";

describe("wearAfter", () => {
  test("the first clicks only wave", () => {
    for (let clicks = 0; clicks <= WAVES_BEFORE_WEAR; clicks++) expect(wearAfter(clicks)).toBe(0);
  });
  test("each click after them wears the photo a step, up to fully worn", () => {
    expect(wearAfter(WAVES_BEFORE_WEAR + 1)).toBeCloseTo(1 / WEAR_STEPS);
    expect(wearAfter(WAVES_BEFORE_WEAR + WEAR_STEPS)).toBe(1);
    expect(wearAfter(WAVES_BEFORE_WEAR + WEAR_STEPS + 20)).toBe(1);
  });
});

/* Distance of a point from the rounded square's edge, inward positive. */
function inset([x, y]: readonly [number, number]) {
  const r = 28;
  const cx = Math.min(Math.max(x, r), 100 - r);
  const cy = Math.min(Math.max(y, r), 100 - r);
  const inCorner = (x < r || x > 100 - r) && (y < r || y > 100 - r);
  if (inCorner) return r - Math.hypot(x - cx, y - cy);
  return Math.min(x, y, 100 - x, 100 - y);
}

describe("wornOutline", () => {
  test("a new photo keeps its exact rounded outline", () => {
    for (const point of wornOutline(0)) expect(Math.abs(inset(point))).toBeLessThan(0.05);
  });

  test("worn, the corners are eaten in raggedly while the sides' middles stay", () => {
    const points = wornOutline(1);
    const insets = points.map(inset);
    expect(Math.max(...insets)).toBeGreaterThan(5);
    // Not one even curve: neighbouring points differ.
    const jumps = insets.slice(1).map((value, i) => Math.abs(value - (insets[i] as number)));
    expect(Math.max(...jumps)).toBeGreaterThan(1);
    // The middle of the top side stays on the edge.
    const top = points.filter(([x, y]) => y < 3 && x > 45 && x < 55);
    expect(top.length).toBeGreaterThan(0);
    for (const point of top) expect(inset(point)).toBeLessThan(0.05);
  });

  test("the same wear always tears the same way, and more wear tears deeper", () => {
    expect(wornOutline(0.5)).toEqual(wornOutline(0.5));
    const deepest = (wear: number) => Math.max(...wornOutline(wear).map(inset));
    expect(deepest(1)).toBeGreaterThan(deepest(0.5));
  });

  test("the mask is an SVG data URL CSS can use", () => {
    expect(wornMask(1)).toStartWith('url("data:image/svg+xml,');
  });
});

describe("canWaveAgain", () => {
  test("a click soon after a wave lets it play out; a later one waves again at once", () => {
    expect(canWaveAgain(1000, 1000 + WAVE_REPEAT_MS - 1)).toBe(false);
    expect(canWaveAgain(1000, 1000 + WAVE_REPEAT_MS)).toBe(true);
    expect(canWaveAgain(Number.NEGATIVE_INFINITY, 0)).toBe(true);
  });
});

describe("photo clicks", () => {
  test("are counted for the whole visit and announced to every photo", () => {
    let heard = 0;
    const stop = subscribePhoto(() => {
      heard += 1;
    });
    const before = photoClicks();
    expect(clickPhoto()).toBe(before + 1);
    expect(photoClicks()).toBe(before + 1);
    expect(heard).toBe(1);
    stop();
    clickPhoto();
    expect(heard).toBe(1);
  });
});
