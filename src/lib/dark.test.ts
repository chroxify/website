import { expect, test } from "bun:test";
import { isDark } from "./dark";

test("a pinned theme wins over the system's, and the system decides otherwise", () => {
  expect(isDark(false, "dark")).toBe(true);
  expect(isDark(true, "light")).toBe(false);
  expect(isDark(true, undefined)).toBe(true);
  expect(isDark(false, undefined)).toBe(false);
});
