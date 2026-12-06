import { expect, test } from "bun:test";
import { countsVisit, onTv } from "./embedded";

test("a page is on the TV only when it is framed", () => {
  const top = {};
  expect(onTv({ self: top, top })).toBe(false);
  expect(onTv({ self: {}, top })).toBe(true);
  expect(onTv(undefined)).toBe(false);
});

test("a page on the TV never counts as a visit", () => {
  const top = {};
  expect(countsVisit({ self: top, top })).toBe(true);
  expect(countsVisit({ self: {}, top })).toBe(false);
  expect(countsVisit(undefined)).toBe(false);
  const crossOrigin = {
    self: {},
    get top(): unknown {
      throw new Error("blocked");
    },
  };
  expect(countsVisit(crossOrigin)).toBe(false);
});
