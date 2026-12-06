import { describe, expect, test } from "bun:test";
import { rgbaToHex } from "./color";

describe("rgbaToHex", () => {
  test("an opaque colour is six digits, lower case", () => {
    expect(rgbaToHex(255, 255, 255)).toBe("#ffffff");
    expect(rgbaToHex(10, 132, 255, 255)).toBe("#0a84ff");
  });

  test("a translucent colour keeps its alpha as two more digits", () => {
    expect(rgbaToHex(0, 0, 0, 20)).toBe("#00000014");
    expect(rgbaToHex(0, 0, 0, 0)).toBe("#00000000");
  });

  test("rounds and clamps out-of-range channels", () => {
    expect(rgbaToHex(-4, 300, 127.6)).toBe("#00ff80");
  });
});
