import { describe, expect, test } from "bun:test";
import type { CraftMeta, PostMeta, WorkMeta } from "@/content/frontmatter";
import { bodyFor, personData, postData, sitePages } from "./pages";

const base = { title: "T", description: "D", date: "2026-01-01", draft: false };
const post: PostMeta = { ...base, kind: "posts", slug: "a-post" };
const craft: CraftMeta = { ...base, kind: "crafts", slug: "folder", image: "folder.webp", wide: false };
const work: WorkMeta = {
  ...base,
  kind: "work",
  slug: "editor",
  company: "Superwall",
  type: "Design",
  role: "Engineer",
  sample: true,
};

describe("sitePages", () => {
  const pages = sitePages({ posts: [{ meta: post }], crafts: [{ meta: craft }], work: [{ meta: work }] });

  test("lists the fixed pages and one per post, craft and case study", () => {
    expect(pages.map((page) => page.path)).toEqual([
      "/",
      "/writing",
      "/writing/a-post",
      "/crafts",
      "/crafts/folder",
      "/work/editor",
      "/txt",
    ]);
  });

  test("gives an entry's page its title, description and date as an article", () => {
    expect(pages.find((page) => page.path === "/crafts/folder")).toEqual({
      path: "/crafts/folder",
      title: "T",
      description: "D",
      type: "article",
      date: "2026-01-01",
    });
    expect(pages[0]).toEqual({ path: "/", jsonLd: personData() });
  });

  test("gives a post its own Open Graph card, and a craft the site's", () => {
    expect(pages.find((page) => page.path === "/writing/a-post")).toMatchObject({
      image: "/og/a-post.png",
      imageAlt: "T, by Christo Todorov",
    });
    expect(pages.find((page) => page.path === "/crafts/folder")?.image).toBeUndefined();
  });

  test("describes me on the home page and each post as a BlogPosting, for search", () => {
    const person = personData();
    expect(person).toMatchObject({ "@type": "Person", name: "Christo Todorov", url: "https://chroxify.com/" });
    expect(person.sameAs).toEqual(["https://github.com/chroxify", "https://x.com/chroxify", "https://linkedin.com/in/chroxify"]);
    expect(pages.find((page) => page.path === "/writing/a-post")?.jsonLd).toEqual(postData(post));
    expect(postData(post)).toMatchObject({
      "@type": "BlogPosting",
      headline: "T",
      datePublished: "2026-01-01",
      url: "https://chroxify.com/writing/a-post",
      image: "https://chroxify.com/og/a-post.png",
    });
    expect(pages.find((page) => page.path === "/crafts/folder")?.jsonLd).toBeUndefined();
  });

  test("lists no entry pages when the lists are empty", () => {
    expect(sitePages({ posts: [], crafts: [], work: [] }).map((page) => page.path)).toEqual([
      "/",
      "/writing",
      "/crafts",
      "/txt",
    ]);
  });
});

describe("bodyFor", () => {
  test("finds the kind and slug of a page with an MDX body", () => {
    expect(bodyFor("/writing/a-post")).toEqual({ kind: "posts", slug: "a-post" });
    expect(bodyFor("/crafts/folder")).toEqual({ kind: "crafts", slug: "folder" });
    expect(bodyFor("/work/editor")).toEqual({ kind: "work", slug: "editor" });
  });

  test("is null for pages without one", () => {
    for (const path of ["/", "/writing", "/crafts", "/design", "/writing/a/b", "/elsewhere/x"]) {
      expect(bodyFor(path)).toBeNull();
    }
  });
});
