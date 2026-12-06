import { describe, expect, test } from "bun:test";
import { arcadeLayout, BEZEL, DECK, fullScreen, MARQUEE } from "./arcade";

describe("arcadeLayout", () => {
  test("the screen keeps the viewport's proportions", () => {
    const layout = arcadeLayout(1280, 900);
    expect(layout.width / layout.height).toBeCloseTo(1280 / 900, 6);
    expect(layout.width).toBeCloseTo(1280 * layout.scale, 6);
  });

  test("the cabinet fits: marquee, bezels, screen and deck stay on screen", () => {
    for (const [w, h] of [[1280, 900], [1440, 800], [1024, 700], [2560, 1400]] as const) {
      const layout = arcadeLayout(w, h);
      expect(layout.x).toBeGreaterThan(0);
      expect(layout.y - BEZEL - MARQUEE).toBeGreaterThanOrEqual(0);
      expect(layout.y + layout.height + BEZEL + DECK).toBeLessThanOrEqual(h);
    }
  });

  test("the screen is centred across", () => {
    const layout = arcadeLayout(1280, 900);
    expect(layout.x * 2 + layout.width).toBeCloseTo(1280, 6);
  });
});

describe("fullScreen", () => {
  test("maps the screen onto the whole viewport", () => {
    const layout = arcadeLayout(1280, 900);
    const zoom = 1 / layout.scale;
    const m = fullScreen(layout).match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/);
    expect(m).not.toBeNull();
    const [tx, ty, s] = [Number(m?.[1]), Number(m?.[2]), Number(m?.[3])];
    expect(s).toBeCloseTo(zoom, 6);
    /* The screen's corners land on the viewport's. */
    expect(tx + layout.x * s).toBeCloseTo(0, 4);
    expect(ty + layout.y * s).toBeCloseTo(0, 4);
    expect(tx + (layout.x + layout.width) * s).toBeCloseTo(1280, 3);
    expect(ty + (layout.y + layout.height) * s).toBeCloseTo(900, 3);
  });
});
