import { describe, expect, test } from "bun:test";
import {
  bufferSize,
  cappedPixelRatio,
  DISSOLVE_IDLE,
  dissolveProgress,
  dissolveTo,
  textureUnits,
  fallbackBackground,
  GRAIN_LAYER,
  isGlsl300,
  follow,
  ShaderClock,
  shaderMode,
  toUnitRgb,
  uniformKind,
} from "./core";

describe("shaderMode", () => {
  const on = { supported: true, reducedMotion: false, onscreen: true, pageVisible: true };

  test("runs only when supported, onscreen, visible and motion is allowed", () => {
    expect(shaderMode(on)).toBe("running");
  });

  test("falls back without WebGL2, whatever else holds", () => {
    expect(shaderMode({ ...on, supported: false })).toBe("fallback");
    expect(shaderMode({ ...on, supported: false, reducedMotion: true })).toBe("fallback");
  });

  test("pauses when the caller stops it, and holds still under reduced motion all the same", () => {
    expect(shaderMode({ ...on, playing: false })).toBe("paused");
    expect(shaderMode({ ...on, playing: true })).toBe("running");
    expect(shaderMode({ ...on, playing: false, reducedMotion: true })).toBe("static");
  });

  test("holds one frame under reduced motion, even offscreen", () => {
    expect(shaderMode({ ...on, reducedMotion: true })).toBe("static");
    expect(shaderMode({ ...on, reducedMotion: true, onscreen: false })).toBe("static");
  });

  test("pauses offscreen and in a hidden tab", () => {
    expect(shaderMode({ ...on, onscreen: false })).toBe("paused");
    expect(shaderMode({ ...on, pageVisible: false })).toBe("paused");
  });
});

describe("cappedPixelRatio", () => {
  test("caps high ratios and never goes below 1", () => {
    expect(cappedPixelRatio(3, 1.5)).toBe(1.5);
    expect(cappedPixelRatio(1.25, 1.5)).toBe(1.25);
    expect(cappedPixelRatio(0.5, 2)).toBe(1);
  });

  test("treats a missing or broken ratio as 1", () => {
    expect(cappedPixelRatio(Number.NaN, 2)).toBe(1);
    expect(cappedPixelRatio(0, 2)).toBe(1);
  });
});

describe("bufferSize", () => {
  test("scales and rounds to whole pixels", () => {
    expect(bufferSize(640, 241, 1.5)).toEqual({ width: 960, height: 362 });
  });

  test("never asks for an empty buffer", () => {
    expect(bufferSize(0, 0, 2)).toEqual({ width: 1, height: 1 });
  });
});

describe("ShaderClock", () => {
  test("counts only while running", () => {
    const clock = new ShaderClock();
    expect(clock.time(1000)).toBe(0);
    clock.resume(1000);
    expect(clock.running).toBe(true);
    expect(clock.time(3000)).toBe(2);
    clock.pause(3000);
    expect(clock.running).toBe(false);
    /* A minute offscreen adds nothing. */
    expect(clock.time(63_000)).toBe(2);
    clock.resume(63_000);
    expect(clock.time(64_000)).toBe(3);
  });

  test("starts from its offset, and repeated resume or pause changes nothing", () => {
    const clock = new ShaderClock(10);
    clock.pause(0);
    expect(clock.time(5000)).toBe(10);
    clock.resume(0);
    clock.resume(500);
    expect(clock.time(1000)).toBe(11);
  });
});

describe("follow", () => {
  test("closes part of the gap, the same over one long step as many short ones", () => {
    const once = follow(0, 1, 0.1);
    let stepped = 0;
    for (let i = 0; i < 10; i++) stepped = follow(stepped, 1, 0.01);
    expect(once).toBeGreaterThan(0);
    expect(once).toBeLessThan(1);
    expect(stepped).toBeCloseTo(once, 6);
  });

  test("clamps a long frame so a stalled tab does not snap", () => {
    expect(follow(0, 1, 5)).toBeCloseTo(follow(0, 1, 0.1), 6);
    expect(follow(0.3, 1, -1)).toBeCloseTo(0.3, 9);
  });
});

describe("fallbackBackground", () => {
  test("is a grained still: grain on top, the glow over the folds, the base under all", () => {
    const value = fallbackBackground(["--shader-base", "--shader-fold", "--shader-glow"]);
    expect(value.startsWith(GRAIN_LAYER)).toBe(true);
    expect(value.endsWith("var(--shader-base)")).toBe(true);
    expect(value.match(/radial-gradient/g)?.length).toBe(3);
    expect(value.indexOf("--shader-glow")).toBeLessThan(value.indexOf("--shader-fold"));
  });

  test("keeps the grain with one colour, and is a plain fill with none", () => {
    expect(fallbackBackground(["--bg-2"])).toBe(`${GRAIN_LAYER}, var(--bg-2)`);
    expect(fallbackBackground([])).toBe("var(--bg-2)");
  });

  test("with two colours the second is a fold, not a glow", () => {
    const value = fallbackBackground(["--bg-1", "--bg-3"]);
    expect(value.match(/radial-gradient/g)?.length).toBe(2);
  });
  test("leaves out the grain image on request, keeping the same gradients", () => {
    const colors = ["--background", "--bg-3", "--primary-1"];
    const plain = fallbackBackground(colors, { grain: false });
    expect(plain).not.toContain("url(");
    expect(plain).toBe(fallbackBackground(colors).replace(`${GRAIN_LAYER}, `, ""));
    expect(fallbackBackground(["--bg-2"], { grain: false })).toBe("var(--bg-2)");
  });
});

describe("isGlsl300", () => {
  test("needs the version line first", () => {
    expect(isGlsl300("#version 300 es\nprecision highp float;")).toBe(true);
    expect(isGlsl300("\n  #version 300 es\n")).toBe(true);
    expect(isGlsl300("precision highp float;\nvoid main() {}")).toBe(false);
    expect(isGlsl300("// #version 300 es\n")).toBe(false);
  });
});

describe("toUnitRgb", () => {
  test("maps bytes to 0–1 and ignores alpha", () => {
    expect(toUnitRgb([255, 0, 51, 255])).toEqual([1, 0, 0.2]);
  });
});

describe("uniformKind", () => {
  test("picks the call by length", () => {
    expect(uniformKind(0.5)).toBe("1f");
    expect(uniformKind([1])).toBe("1f");
    expect(uniformKind([1, 2])).toBe("2f");
    expect(uniformKind([1, 2, 3])).toBe("3f");
    expect(uniformKind([1, 2, 3, 4])).toBe("4f");
  });

  test("refuses more than four numbers", () => {
    expect(() => uniformKind([1, 2, 3, 4, 5])).toThrow();
  });
});

describe("textureUnits", () => {
  test("gives each named image a unit in order, skipping one with no image", () => {
    expect(textureUnits({ u_from: "/a.png", u_to: null, u_mask: "/b.png" })).toEqual([
      ["u_from", "/a.png"],
      ["u_mask", "/b.png"],
    ]);
  });

  test("refuses more than the 8 units WebGL1 guarantees", () => {
    const many = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`u_${i}`, `/${i}.png`]));
    expect(() => textureUnits(many)).toThrow();
  });
});

describe("dissolveProgress", () => {
  test("runs 0 to 1 over the duration, eased out, and holds at the ends", () => {
    expect(dissolveProgress(1000, 900, 280)).toBe(0);
    expect(dissolveProgress(1000, 1000, 280)).toBe(0);
    expect(dissolveProgress(1000, 1140, 280)).toBeCloseTo(0.875);
    expect(dissolveProgress(1000, 1280, 280)).toBe(1);
    expect(dissolveProgress(1000, 5000, 280)).toBe(1);
  });

  test("lands at once with no duration, or from a start in the far past", () => {
    expect(dissolveProgress(1000, 1000, 0)).toBe(1);
    expect(dissolveProgress(Number.NEGATIVE_INFINITY, 0, 280)).toBe(1);
  });
});

describe("dissolveTo", () => {
  test("shows the first still at once", () => {
    const next = dissolveTo(DISSOLVE_IDLE, "a", 1000, 280);
    expect(next.from).toBe("a");
    expect(next.to).toBe("a");
    expect(dissolveProgress(next.start, 1000, 280)).toBe(1);
  });

  test("dissolves from the shown still to the next, starting now", () => {
    const shown = dissolveTo(DISSOLVE_IDLE, "a", 0, 280);
    expect(dissolveTo(shown, "b", 1000, 280)).toEqual({ from: "a", to: "b", start: 1000 });
  });

  test("keeps going when the pointer stays on the same still", () => {
    const moving = { from: "a", to: "b", start: 1000 };
    expect(dissolveTo(moving, "b", 1100, 280)).toBe(moving);
  });

  test("moving on mid-dissolve starts from whichever still was more visible", () => {
    const moving = { from: "a", to: "b", start: 1000 };
    // 20ms in, "a" still mostly shows.
    expect(dissolveTo(moving, "c", 1020, 280).from).toBe("a");
    // 200ms in, "b" has all but landed.
    expect(dissolveTo(moving, "c", 1200, 280).from).toBe("b");
  });

  test("with no duration (reduced motion) the next still lands at once", () => {
    const shown = dissolveTo(DISSOLVE_IDLE, "a", 0, 280);
    const next = dissolveTo(shown, "b", 1000, 0);
    expect(next.from).toBe("b");
    expect(next.to).toBe("b");
    // Measured at the real dissolve length, it has already landed.
    expect(dissolveProgress(next.start, 1000, 280)).toBe(1);
  });

  test("off every still, it rests", () => {
    expect(dissolveTo({ from: "a", to: "b", start: 0 }, null, 10, 280)).toBe(DISSOLVE_IDLE);
  });
});
