import { describe, expect, test } from "bun:test";
import { byDate, findBySlug } from "./collection";
import type { PostMeta } from "./frontmatter";

const entry = (slug: string, date: string, title = slug) => ({
  meta: { kind: "posts", slug, title, description: "", date, draft: false } satisfies PostMeta,
});

const list = byDate([entry("b", "2026-01-02"), entry("a", "2025-06-01"), entry("d", "2026-03-01"), entry("c", "2026-01-02", "a title")]);

describe("collection", () => {
  test("sorts newest first, ties by title", () => {
    expect(list.map((item) => item.meta.slug)).toEqual(["d", "c", "b", "a"]);
  });

  test("finds by slug", () => {
    expect(findBySlug(list, "b")?.meta.date).toBe("2026-01-02");
    expect(findBySlug(list, "nope")).toBeUndefined();
  });
});
