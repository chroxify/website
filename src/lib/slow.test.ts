import { afterEach, expect, test } from "bun:test";
import { holdShift, holdSlowFinger, slowHeld } from "./slow";

afterEach(() => {
  holdShift(false);
  holdSlowFinger(false);
});

test("nothing held plays at normal speed", () => {
  expect(slowHeld()).toBe(false);
});

test("Shift or a second finger slows the dissolve, each on its own", () => {
  holdShift(true);
  expect(slowHeld()).toBe(true);
  holdShift(false);
  holdSlowFinger(true);
  expect(slowHeld()).toBe(true);
  holdSlowFinger(false);
  expect(slowHeld()).toBe(false);
});

test("lifting the finger does not cancel a held Shift", () => {
  holdShift(true);
  holdSlowFinger(true);
  holdSlowFinger(false);
  expect(slowHeld()).toBe(true);
});
