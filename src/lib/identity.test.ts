import { describe, expect, test } from "bun:test";
import { avatarScale, DOCK, dockProgress, fadeOut, headerShowsName, nameScale, textShift } from "./identity";

describe("identity dock", () => {
  test("progress runs from 0 at rest to 1 once docked, and holds there", () => {
    expect(dockProgress(0, 120)).toBe(0);
    expect(dockProgress(60, 120)).toBe(0.5);
    expect(dockProgress(120, 120)).toBe(1);
    expect(dockProgress(900, 120)).toBe(1);
    expect(dockProgress(-40, 120)).toBe(0);
  });

  test("with no distance to travel it is docked as soon as the page moves", () => {
    expect(dockProgress(0, 0)).toBe(0);
    expect(dockProgress(1, 0)).toBe(1);
  });

  test("docked, the photo is the header's 22px and the name is text-sm", () => {
    expect(avatarScale(0)).toBe(1);
    expect(DOCK.avatarRest * avatarScale(1)).toBeCloseTo(DOCK.avatarDocked);
    expect(DOCK.nameRest * nameScale(1)).toBeCloseTo(DOCK.nameDocked);
  });

  test("the words follow the shrinking photo and the closing gap", () => {
    expect(textShift(0)).toBe(-0);
    expect(textShift(1)).toBe(-20);
  });

  test("at rest the photo is exactly as tall as the name and the line under it", () => {
    expect<number>(DOCK.avatarRest).toBe(20 + 18);
  });

  test("the line under the name is gone well before the dock", () => {
    expect(fadeOut(0)).toBe(1);
    expect(fadeOut(0.2)).toBeCloseTo(0.5);
    expect(fadeOut(0.4)).toBe(0);
    expect(fadeOut(1)).toBe(0);
  });

  test("the header shows its own name everywhere but home", () => {
    expect(headerShowsName("/")).toBe(false);
    expect(headerShowsName("/writing")).toBe(true);
  });
});
