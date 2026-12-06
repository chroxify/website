import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "@mdx-js/mdx";
import { type CraftMeta, KINDS, type WorkMeta } from "./frontmatter";
import { findJob } from "./home";
import { MDX_OPTIONS } from "./mdx-options";
import { readKind } from "./vite-plugin";

/* The real files under content/: every one has valid frontmatter (readKind
   throws on a bad field) and compiles as MDX, so a broken post fails here
   rather than in the build. */
const root = fileURLToPath(new URL("../..", import.meta.url));
const entries = KINDS.flatMap((kind) => readKind(root, kind));

describe("content files", () => {
  for (const entry of entries) {
    test(`${entry.meta.kind}/${entry.meta.slug} compiles and lists its sections`, async () => {
      const output = String(await compile(readFileSync(entry.path, "utf8"), MDX_OPTIONS));
      expect(output).toContain("export const headings");
    });
  }

  test("every published post has its Open Graph card in public/og", () => {
    const published = readKind(root, "posts").filter((entry) => !entry.meta.draft);
    expect(published.map((entry) => entry.meta.slug)).toContain("compaction-is-the-wrong-primitive");
    for (const entry of published) expect(existsSync(`${root}public/og/${entry.meta.slug}.png`)).toBe(true);
  });

  test("the writing list holds the three posts being written, one of them published", () => {
    const list = readKind(root, "posts").map((entry) => entry.meta);
    expect(list.map((meta) => meta.slug).sort()).toEqual([
      "attributing-views-to-revenue",
      "compaction-is-the-wrong-primitive",
      "rebuilding-my-portfolio",
    ]);
    expect(list.find((meta) => meta.slug === "attributing-views-to-revenue")?.title).toBe("Attributing views to revenue");
  });

  const crafts = readKind(root, "crafts").map((entry) => entry.meta as CraftMeta);
  const still = (file: string) => existsSync(`${root}src/assets/crafts/${file}`);

  test("all seven crafts are here, each with its live demo", () => {
    expect(crafts.map((craft) => craft.slug).sort()).toEqual([
      "carousel",
      "dynamic-input-label",
      "filters",
      "folder",
      "order",
      "quick-reaction",
      "waitlist",
    ]);
    for (const craft of crafts) {
      const source = readFileSync(`${root}content/crafts/${craft.slug}.mdx`, "utf8");
      expect(source).toContain(`from "@/components/crafts/${craft.slug}"`);
      expect(source).toMatch(/<\w+Demo \/>/);
    }
  });

  test("every craft's still exists, and one with photographs has a dark still", () => {
    for (const craft of crafts) {
      expect(still(craft.image)).toBe(true);
      if (craft.darkImage) expect(still(craft.darkImage)).toBe(true);
    }
    /* Inverting a photograph makes a negative, so these carry a still drawn for dark. */
    for (const slug of ["carousel", "folder"]) {
      expect(crafts.find((craft) => craft.slug === slug)?.darkImage).toBeDefined();
    }
  });

  test("the three case studies have their /work URLs, belong to a job on the home page and stay drafts while being written", () => {
    const work = readKind(root, "work").map((entry) => entry.meta as WorkMeta);
    expect(work.map((item) => item.slug).sort()).toEqual(["canvas-editor", "superwall-for-agents", "teleport"]);
    for (const item of work) {
      expect(findJob(item.company)?.name).toBe(item.company);
      expect(item.sample).toBe(false);
      const body = readFileSync(join(root, "content/work", `${item.slug}.mdx`), "utf8");
      expect(body).not.toMatch(/placeholder|sample case study|on its way/i);
      /* A study still being written is a draft, so its "To write" notes
         never reach a production build. */
      if (/\*\*(To write|Optional):\*\*/.test(body)) expect(item.draft).toBe(true);
    }
  });
});
