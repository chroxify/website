import { describe, expect, test } from "bun:test";
import { absolute, richText, siteText, wrap } from "./site-text";

const site = {
  name: "Christo Todorov",
  role: "Design Engineer",
  intro: [["I live in ", { text: "Berlin, Germany", place: "berlin" as const }, " and work at ", { text: "Superwall", href: "https://superwall.com" }, "."]],
  experience: [
    {
      name: "Superwall",
      role: "Design Engineer",
      href: "https://superwall.com",
      mark: { kind: "monogram" as const },
      period: { start: 2024, end: null },
      description: ["Paywalls."],
    },
  ],
  projects: [
    { name: "Shinsa", href: "https://shinsa.dev", year: 2026, mark: { kind: "monogram" as const }, description: ["Agents."], badges: [] },
  ],
  posts: [{ slug: "a-post", title: "A post", date: "2026-11-02" }],
  crafts: [{ slug: "folder", title: "Folder", description: "A folder.", date: "2024-01-01" }],
  work: [{ slug: "editor", title: "Editor", description: "", date: "2025-01-01", company: "Superwall" }],
  socials: [{ name: "Mail", href: "mailto:me@example.com", label: "me", icon: "IconEmail1" as const }],
};

describe("siteText", () => {
  test("wraps its prose to the width it is given, for a phone's narrower line", () => {
    const long = { ...site, intro: [["word ".repeat(30).trim()]] };
    const prose = (out: string) => out.split("\n").filter((line) => line.startsWith("word"));
    expect(Math.max(...prose(siteText(long, "https://example.com", 34)).map((line) => line.length))).toBeLessThanOrEqual(34);
    expect(Math.max(...prose(siteText(long, "https://example.com")).map((line) => line.length))).toBeGreaterThan(34);
  });

  const text = siteText(site, "https://example.com");

  test("has every section of the site, in the page's order", () => {
    const order = ["Christo Todorov", "Experience", "Projects", "Writing", "Experiments", "Contact"].map((part) => text.indexOf(part));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test("writes links out after their words and keeps places plain", () => {
    expect(text).toContain("Superwall <https://superwall.com>");
    expect(text).toContain("Berlin, Germany and work");
    expect(text).toContain("https://example.com/writing/a-post");
    expect(text).toContain("https://example.com/crafts/folder");
    expect(text).toContain("- Editor <https://example.com/work/editor>");
    expect(text).toContain("Mail: me@example.com");
    expect(text).toContain("Superwall, Design Engineer (2024 – Now)");
  });

  test("leaves out Writing when nothing is published", () => {
    expect(siteText({ ...site, posts: [] })).not.toContain("Writing\n");
  });
});

test("wrap keeps lines within the width and indents each", () => {
  const lines = wrap("word ".repeat(40), "  ", 30).split("\n");
  expect(lines.length).toBeGreaterThan(1);
  for (const line of lines) {
    expect(line.length).toBeLessThanOrEqual(30);
    expect(line.startsWith("  word")).toBe(true);
  }
});

test("richText and absolute", () => {
  expect(richText(["a ", { text: "b", href: "/x" }], "https://e.com")).toBe("a b <https://e.com/x>");
  expect(absolute("mailto:x@y.z")).toBe("x@y.z");
});
