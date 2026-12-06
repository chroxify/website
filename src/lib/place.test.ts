import { describe, expect, test } from "bun:test";
import {
  BERLIN_SCALE,
  type Camera,
  clampCamera,
  degPerPx,
  distanceKm,
  flight,
  formatLonLat,
  glide,
  GLIDE_MS,
  pinch,
  framing,
  landed,
  CLOSE,
  MAX_SCALE,
  nextTilt,
  OPEN_DELAY_MS,
  pan,
  PRETZEL_CLICKS,
  pretzelShare,
  project,
  SPINS,
  wrap,
  youLine,
  ZOOM_MS,
  zoomAt,
} from "./place";

const WORLD: Camera = { centre: [8, 20], scale: 1 };
const BERLIN: Camera = { centre: [13.4, 52.5], scale: 4 };

describe("flight", () => {
  test("waits out the open delay on the whole globe, then lands facing the pin", () => {
    const first = flight(WORLD, BERLIN, 0, OPEN_DELAY_MS);
    expect(first.scale).toBe(1);
    expect(first.centre[1]).toBeCloseTo(20);
    const end = flight(WORLD, BERLIN, 0, OPEN_DELAY_MS + ZOOM_MS);
    expect(end.scale).toBeCloseTo(4);
    expect(end.centre[0]).toBeCloseTo(13.4);
    expect(end.centre[1]).toBeCloseTo(52.5);
    expect(flight(WORLD, BERLIN, 0, OPEN_DELAY_MS + ZOOM_MS * 3)).toEqual(end);
  });
  test("spins the globe eastward the whole way, twice round", () => {
    let turned = 0;
    let last = flight(WORLD, BERLIN, 0, OPEN_DELAY_MS).centre[0];
    for (let t = 1; t <= 200; t += 1) {
      const lon = flight(WORLD, BERLIN, 0, OPEN_DELAY_MS + (ZOOM_MS * t) / 200).centre[0];
      const step = wrap(lon - last);
      expect(step).toBeGreaterThanOrEqual(-1e-9);
      turned += step;
      last = lon;
    }
    expect(turned).toBeGreaterThan(360 * SPINS - 1);
  });
  test("leans in only after the first turn, and only ever closes in", () => {
    expect(flight(WORLD, BERLIN, 0, OPEN_DELAY_MS + ZOOM_MS * 0.3).scale).toBe(1);
    let scale = 0;
    for (let t = 0; t <= ZOOM_MS; t += ZOOM_MS / 20) {
      const next = flight(WORLD, BERLIN, 0, OPEN_DELAY_MS + t).scale;
      expect(next).toBeGreaterThanOrEqual(scale);
      scale = next;
    }
  });
  test("is there at once under reduced motion, and knows when it has landed", () => {
    expect(flight(WORLD, BERLIN, 0, 0, true).scale).toBeCloseTo(4);
    expect(landed(0, 0, true)).toBe(true);
    expect(landed(0, OPEN_DELAY_MS + ZOOM_MS - 1)).toBe(false);
    expect(landed(0, OPEN_DELAY_MS + ZOOM_MS)).toBe(true);
  });
});

describe("the globe's projection", () => {
  test("the place it faces sits in the middle; the far side is hidden", () => {
    const here = project(BERLIN, [13.4, 52.5]);
    expect(here.x).toBeCloseTo(0);
    expect(here.y).toBeCloseTo(0);
    expect(here.visible).toBe(true);
    expect(project(BERLIN, [13.4 - 180, -52.5]).visible).toBe(false);
  });
  test("east is right and north is up", () => {
    expect(project(BERLIN, [30, 52.5]).x).toBeGreaterThan(0);
    expect(project(BERLIN, [13.4, 60]).y).toBeGreaterThan(0);
  });
  test("framing two far places shows both on the visible face", () => {
    const newYork: [number, number] = [-74, 40.7];
    const view = framing([13.4, 52.5], newYork);
    expect(project(view, newYork).visible).toBe(true);
    expect(project(view, [13.4, 52.5]).visible).toBe(true);
    expect(view.scale).toBeGreaterThanOrEqual(1);
  });
});

describe("turning the globe by hand", () => {
  test("a drag turns the globe with the pointer", () => {
    const moved = pan(BERLIN, 10, -10, 288, 144);
    expect(moved.centre[0]).toBeLessThan(13.4);
    expect(moved.centre[1]).toBeLessThan(52.5);
    expect(moved.scale).toBe(4);
    expect(degPerPx(288, 144, 8)).toBeCloseTo(degPerPx(288, 144, 4) / 2);
  });
  test("zooming toward a point moves the view toward it", () => {
    const zoomed = zoomAt(BERLIN, 2, 60, -20, 288, 144);
    expect(zoomed.scale).toBe(8);
    expect(zoomed.centre[0]).toBeGreaterThan(13.4);
    expect(zoomed.centre[1]).toBeGreaterThan(52.5);
  });
  test("stays sane: scale bounded, longitude wrapped, latitude short of the poles", () => {
    expect(zoomAt(BERLIN, 1000, 0, 0, 288, 144).scale).toBe(MAX_SCALE);
    expect(zoomAt(BERLIN, 0.001, 0, 0, 288, 144).scale).toBe(1);
    expect(clampCamera({ centre: [190, 52], scale: 2 }).centre[0]).toBeCloseTo(-170);
    expect(clampCamera({ centre: [0, 120], scale: 2 }).centre[1]).toBe(80);
  });
});

test("formatLonLat writes latitude first, with hemispheres", () => {
  expect(formatLonLat([13.405, 52.52])).toBe("52.52° N, 13.40° E");
  expect(formatLonLat([-74.006, -33.87])).toBe("33.87° S, 74.01° W");
});

test("distanceKm measures along the globe", () => {
  expect(distanceKm([13.405, 52.52], [13.405, 52.52])).toBe(0);
  const newYork = distanceKm([13.405, 52.52], [-74.006, 40.713]);
  expect(newYork).toBeGreaterThan(6300);
  expect(newYork).toBeLessThan(6450);
});

test("pretzelShare grows with clicks and fills the whole map", () => {
  expect(pretzelShare(0)).toBe(0);
  expect(pretzelShare(1)).toBeGreaterThan(0);
  expect(pretzelShare(2)).toBeGreaterThan(pretzelShare(1));
  expect(pretzelShare(PRETZEL_CLICKS)).toBe(1);
  expect(pretzelShare(99)).toBe(1);
});

test("nextTilt turns the pretzel somewhere new each click, within bounds", () => {
  let tilt = 0;
  const values = [0.9, 0.1, 0.5, 0.52, 0.3];
  let i = 0;
  const random = () => values[i++ % values.length] ?? 0.5;
  for (let click = 0; click < 10; click += 1) {
    const next = nextTilt(tilt, random);
    expect(Math.abs(next - tilt)).toBeGreaterThanOrEqual(8);
    expect(Math.abs(next)).toBeLessThanOrEqual(24);
    tilt = next;
  }
});

describe("youLine", () => {
  const NEW_YORK = { city: "", lon: -74.01, lat: 40.71 };

  test("a far-away visitor with no city is not placed in the time zone's city", () => {
    /* 6,385 km from Berlin, with a browser still on Berlin's time. */
    expect(Math.round(distanceKm([13.405, 52.52], [NEW_YORK.lon, NEW_YORK.lat]))).toBe(6385);
    expect(youLine(NEW_YORK, "Europe/Berlin")).toBe("You");
  });

  test("the Worker's city wins over the time zone", () => {
    expect(youLine({ ...NEW_YORK, city: "New York" }, "Europe/Berlin")).toBe("You, in New York");
    expect(youLine({ ...NEW_YORK, city: "  " }, "Europe/Berlin")).toBe("You");
  });

  test("with no known location, the time zone's city is the hint", () => {
    expect(youLine(null, "America/New_York")).toBe("You, in New York");
    expect(youLine(null, "UTC")).toBe("You");
    expect(youLine(null, null)).toBe("You");
  });
});

describe("BERLIN_SCALE", () => {
  test("the city view lies between the opening lean and the deepest zoom", () => {
    expect(BERLIN_SCALE).toBeGreaterThan(CLOSE * 10);
    expect(BERLIN_SCALE).toBeLessThan(MAX_SCALE);
  });
});

describe("two fingers on the globe", () => {
  const W = 288;
  const H = 144;
  test("spreading the fingers about the centre zooms by how far they spread, and does not move", () => {
    const next = pinch(BERLIN, [{ x: -20, y: 0 }, { x: 20, y: 0 }], [{ x: -40, y: 0 }, { x: 40, y: 0 }], W, H);
    expect(next.scale).toBeCloseTo(8);
    expect(next.centre[0]).toBeCloseTo(13.4);
    expect(next.centre[1]).toBeCloseTo(52.5);
  });
  test("pinching the fingers together zooms out", () => {
    expect(pinch(BERLIN, [{ x: -40, y: 0 }, { x: 40, y: 0 }], [{ x: -10, y: 0 }, { x: 10, y: 0 }], W, H).scale).toBeCloseTo(1);
  });
  test("moving both fingers together turns the globe exactly as a one-finger drag does", () => {
    const next = pinch(BERLIN, [{ x: -20, y: 0 }, { x: 20, y: 0 }], [{ x: -10, y: -10 }, { x: 30, y: -10 }], W, H);
    const dragged = pan(BERLIN, 10, -10, W, H);
    expect(next.scale).toBeCloseTo(4);
    expect(next.centre[0]).toBeCloseTo(dragged.centre[0]);
    expect(next.centre[1]).toBeCloseTo(dragged.centre[1]);
  });
  test("a spread off-centre zooms toward the fingers, like a scroll there", () => {
    const next = pinch(BERLIN, [{ x: 40, y: -20 }, { x: 80, y: -20 }], [{ x: 20, y: -20 }, { x: 100, y: -20 }], W, H);
    const scrolled = zoomAt(BERLIN, 2, 60, -20, W, H);
    expect(next.centre[0]).toBeCloseTo(scrolled.centre[0]);
    expect(next.centre[1]).toBeCloseTo(scrolled.centre[1]);
  });
  test("fingers on top of each other only move it; repeated spreads still stop at the deepest zoom", () => {
    expect(pinch(BERLIN, [{ x: 0, y: 0 }, { x: 0, y: 0 }], [{ x: 5, y: 0 }, { x: 5, y: 0 }], W, H).scale).toBe(4);
    let camera = BERLIN;
    for (let i = 0; i < 20; i++) camera = pinch(camera, [{ x: -10, y: 0 }, { x: 10, y: 0 }], [{ x: -40, y: 0 }, { x: 40, y: 0 }], W, H);
    expect(camera.scale).toBe(MAX_SCALE);
  });
});

describe("glide", () => {
  const to: Camera = { centre: [14, 53], scale: 10 };
  test("starts where it was, ends where it goes, zooming evenly in log space", () => {
    const start = glide(BERLIN, to, 0, 0);
    expect(start.scale).toBeCloseTo(4);
    expect(start.centre[0]).toBeCloseTo(13.4);
    expect(start.centre[1]).toBeCloseTo(52.5);
    const end = glide(BERLIN, to, 0, GLIDE_MS);
    expect(end.scale).toBeCloseTo(10);
    expect(end.centre[0]).toBeCloseTo(14);
    const mid = glide(BERLIN, to, 0, GLIDE_MS / 2);
    expect(mid.scale).toBeGreaterThan(4);
    expect(mid.scale).toBeLessThan(10);
  });
  test("goes the short way round the date line", () => {
    const mid = glide({ centre: [170, 0], scale: 2 }, { centre: [-170, 0], scale: 2 }, 0, GLIDE_MS / 2);
    expect(Math.abs(mid.centre[0])).toBeGreaterThan(170);
  });
  test("is there at once under reduced motion", () => {
    expect(glide(BERLIN, to, 0, 0, true).scale).toBeCloseTo(10);
  });
});
