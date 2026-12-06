import { describe, expect, test } from "bun:test";
import { opensDraft } from "./draft";

describe("opensDraft", () => {
  test("a published page always opens", () => {
    expect(opensDraft(false, false, "")).toBe(true);
    expect(opensDraft(undefined, true, "")).toBe(true);
  });
  test("a draft is a 404 without ?draft, even in dev", () => {
    expect(opensDraft(true, true, "")).toBe(false);
    expect(opensDraft(true, true, "?foo=1")).toBe(false);
  });
  test("?draft opens a draft only in dev", () => {
    expect(opensDraft(true, true, "?draft")).toBe(true);
    expect(opensDraft(true, false, "?draft")).toBe(false);
  });
});
