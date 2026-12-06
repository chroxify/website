import { describe, expect, test } from "bun:test";
import type { CraftMeta, PostMeta, WorkMeta } from "@/content/frontmatter";
import { feedFiles, ROBOTS_TXT } from "./feeds";

const post = (slug: string, draft: boolean) =>
  ({ meta: { slug, title: slug, description: "D", date: "2026-10-25", draft } as unknown as PostMeta });

describe("feedFiles", () => {
  const files = feedFiles({
    posts: [post("live", false), post("soon", true)],
    crafts: [{ meta: { slug: "folder", title: "Folder", description: "D", date: "2024-07-08", draft: false } as unknown as CraftMeta }],
    work: [] as { meta: WorkMeta }[],
  });

  test("the feed and sitemap hold published posts and leave drafts out", () => {
    expect(files["/rss.xml"]).toContain("https://chroxify.com/writing/live");
    expect(files["/rss.xml"]).not.toContain("/writing/soon");
    expect(files["/sitemap.xml"]).toContain("<loc>https://chroxify.com/writing/live</loc>");
    expect(files["/sitemap.xml"]).toContain("<loc>https://chroxify.com/crafts/folder</loc>");
    expect(files["/sitemap.xml"]).not.toContain("/writing/soon");
  });

  test("robots.txt allows every page and names the sitemap", () => {
    expect(files["/robots.txt"]).toBe(ROBOTS_TXT);
    expect(ROBOTS_TXT).toContain("Sitemap: https://chroxify.com/sitemap.xml");
  });
});
