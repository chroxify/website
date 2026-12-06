import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { contentModule, readFrontmatter, readKind } from "./vite-plugin";

const root = mkdtempSync(join(tmpdir(), "site-content-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const write = (kind: string, name: string, head: string) => {
  mkdirSync(join(root, "content", kind), { recursive: true });
  writeFileSync(join(root, "content", kind, name), `---\n${head}\n---\n\n# Body\n`);
};

write("posts", "live.mdx", "slug: live\ntitle: Live\ndescription: Out.\ndate: 2026-12-01");
write("posts", "draft.mdx", "slug: draft\ntitle: Draft\ndescription: Not yet.\ndate: 2026-12-02\ndraft: true");
writeFileSync(join(root, "content", "posts", "notes.txt"), "not content");

describe("readFrontmatter", () => {
  test("reads the YAML block at the top", () => {
    expect(readFrontmatter("---\ntitle: Hi\ndate: 2026-01-01\n---\nbody")).toEqual({ title: "Hi", date: "2026-01-01" });
  });

  test("is undefined without one", () => {
    expect(readFrontmatter("# Just a heading\n---\n")).toBeUndefined();
  });
});

describe("readKind", () => {
  test("reads every .mdx file of a kind, checked, in file order", () => {
    expect(readKind(root, "posts").map((entry) => entry.meta.slug)).toEqual(["draft", "live"]);
  });

  test("a kind without a folder is empty", () => {
    expect(readKind(root, "crafts")).toEqual([]);
  });

  test("a bad file stops the read with its path", () => {
    write("work", "broken.mdx", "slug: broken\ntitle: Broken");
    expect(() => readKind(root, "work")).toThrow("content/work/broken.mdx");
    rmSync(join(root, "content", "work"), { recursive: true });
  });
});

describe("contentModule", () => {
  const entries = { posts: readKind(root, "posts"), crafts: [], work: [] };

  test("lists drafts in dev, with a lazy root-relative import", () => {
    const source = contentModule(root, entries, true);
    expect(source).toContain('"slug":"draft"');
    expect(source).toContain('load: () => import("/content/posts/live.mdx")');
    expect(source).toContain("export const crafts = [\n\n];");
  });

  test("leaves a draft's body out of a production build and lists it as upcoming", () => {
    const source = contentModule(root, entries, false);
    expect(source).toContain('"slug":"live"');
    expect(source).not.toContain("draft.mdx");
    const [listed, upcoming] = source.split("export const upcoming");
    expect(listed).not.toContain('"slug":"draft"');
    expect(upcoming).toContain('"slug":"draft"');
  });
});
