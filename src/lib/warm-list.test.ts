import { expect, test } from "bun:test";
import { warmList } from "./warm-list";

test("a pointer that can hover warms the stills too", () => {
  expect(warmList(true, ["me.webp"], ["still.webp"])).toEqual(["me.webp", "still.webp"]);
});

test("a phone warms only what it will see: the photo and marks", () => {
  expect(warmList(false, ["me.webp"], ["still.webp"])).toEqual(["me.webp"]);
});
