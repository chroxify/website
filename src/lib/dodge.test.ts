import { expect, test } from "bun:test";
import { DODGES, dodges, NOTES, swap } from "./dodge";

test("LinkedIn dodges a couple of times, then lets you through", () => {
  expect(dodges(0)).toBe(true);
  expect(dodges(DODGES - 1)).toBe(true);
  expect(dodges(DODGES)).toBe(false);
  expect(NOTES.length as number).toBe(DODGES + 1);
});

test("swap trades two entries and leaves the rest", () => {
  const list = ["mail", "github", "x", "linkedin"];
  expect(swap(list, (s) => s === "linkedin", (s) => s === "x")).toEqual(["mail", "github", "linkedin", "x"]);
  expect(swap(list, (s) => s === "nope", (s) => s === "x")).toBe(list);
});
