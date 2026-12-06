import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { hrefKind } from "@/lib/href";
import {
  findJob,
  workFor,
  experience,
  intro,
  isLink,
  latestPosts,
  showsAllPostsLink,
  postHref,
  markFor,
  type Mark,
  monogram,
  plainText,
  previewFor,
  previews,
  projects,
  type RichText,
  socials,
} from "./home";

const asset = (folder: string, file: string) =>
  fileURLToPath(new URL(`../assets/${folder}/${file}`, import.meta.url));

const links = (text: RichText) => text.filter(isLink);

const markFiles = (marks: Mark[]) => marks.flatMap((mark) => (mark.kind === "image" ? [mark.file] : []));

describe("projects", () => {
  test("are listed newest first", () => {
    const years = projects.map((project) => project.year);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });

  test("have unique names and each opens another site", () => {
    expect(new Set(projects.map((project) => project.name)).size).toBe(projects.length);
    for (const project of projects) expect(hrefKind(project.href)).toBe("external");
  });
});

describe("experience", () => {
  test("starts before it ends, and links only to other sites", () => {
    for (const item of experience) {
      if (item.period.end !== null) expect(item.period.end).toBeGreaterThanOrEqual(item.period.start);
      if (item.href) expect(hrefKind(item.href)).toBe("external");
    }
  });
});

describe("inline links", () => {
  test("every link in a description has text and goes to another site", () => {
    for (const text of [...experience, ...projects].map((item) => item.description)) {
      for (const link of links(text)) {
        expect(link.text.length).toBeGreaterThan(0);
        expect(hrefKind(link.href)).toBe("external");
      }
    }
  });
});

describe("files", () => {
  test("every mark a row names exists", () => {
    for (const file of markFiles([...experience, ...projects].map((item) => item.mark))) {
      expect(existsSync(asset("marks", file))).toBe(true);
    }
  });
});

describe("contact", () => {
  test("mail is a mailto link whose label is the address; the rest are other sites", () => {
    const [mail, ...rest] = socials;
    expect(mail?.href).toBe(`mailto:${mail?.label}`);
    for (const social of rest) expect(hrefKind(social.href)).toBe("external");
  });
});

describe("helpers", () => {
  test("monogram takes the first letter or digit, upper-cased", () => {
    expect(monogram("json.cf")).toBe("J");
    expect(monogram("Freelance & Open Source")).toBe("F");
    expect(monogram("&&")).toBe("·");
  });

  test("plainText joins strings and link text", () => {
    expect(plainText(["Won ", { text: "Best", href: "https://a.b" }, "."])).toBe("Won Best.");
  });
});

describe("markFor", () => {
  test("finds the mark of an experience or project by its link", () => {
    expect(markFor("https://superwall.com")).toEqual({
      name: "Superwall",
      mark: { kind: "image", file: "superwall.svg" },
    });
    expect(markFor("https://kodama.sh/")?.name).toBe("Kodama");
  });

  test("finds nothing for a link no row has", () => {
    expect(markFor("https://example.com")).toBeUndefined();
    expect(markFor("")).toBeUndefined();
  });

  test("gives the intro's Superwall link its mark", () => {
    const linked = intro.flatMap(links);
    expect(linked.map((link) => markFor(link.href)?.name)).toContain("Superwall");
  });
});

test("a post's row links to its own page", () => {
  expect(postHref({ slug: "a" })).toBe("/writing/a");
});

describe("latestPosts", () => {
  const post = (slug: string, date: string) => ({ slug, title: slug, date });

  test("lists newest first and keeps a tie in its order", () => {
    const list = [post("a", "2024-01-02"), post("b", "2025-03-01"), post("c", "2024-01-02")];
    expect(latestPosts(list).map((p) => p.slug)).toEqual(["b", "a", "c"]);
  });

  test("stops at the limit and never changes the list it was given", () => {
    const list = [post("a", "2021-01-01"), post("b", "2022-01-01"), post("c", "2023-01-01")];
    expect(latestPosts(list, 2).map((p) => p.slug)).toEqual(["c", "b"]);
    expect(latestPosts(list, -1)).toEqual([]);
    expect(list[0]?.slug).toBe("a");
  });

  test("is empty when there are no posts", () => {
    expect(latestPosts([])).toEqual([]);
  });

  test("puts drafts after every published post, filling the limit and never past it", () => {
    const draft = (slug: string, date: string) => ({ ...post(slug, date), draft: true });
    const list = [draft("x", "2030-01-01"), post("a", "2021-01-01"), draft("y", "2030-02-01"), draft("z", "2030-03-01")];
    expect(latestPosts(list).map((p) => p.slug)).toEqual(["a", "z", "y", "x"]);
    expect(latestPosts(list, 3).map((p) => p.slug)).toEqual(["a", "z", "y"]);
    expect(latestPosts(list, 4, 1).map((p) => p.slug)).toEqual(["a", "z"]);
    expect(latestPosts(list, 1).map((p) => p.slug)).toEqual(["a"]);
  });
});

describe("case studies", () => {
  const entry = (slug: string, company: string) => ({ meta: { slug, company } });
  const list = [entry("a", "Superwall"), entry("b", "Elsewhere"), entry("c", "Superwall")];

  test("a job lists the work that names it as its company, in the order given", () => {
    expect(workFor({ name: "Superwall" }, list).map((item) => item.meta.slug)).toEqual(["a", "c"]);
    expect(workFor({ name: "Nobody" }, list)).toEqual([]);
  });

  test("a company is found as its job, and an unknown one is not", () => {
    expect(findJob("Superwall")?.name).toBe("Superwall");
    expect(findJob("Nobody")).toBeUndefined();
  });
});

describe("projects", () => {
  test("each has its line, and its preview still when it has one", () => {
    for (const project of projects) {
      const text = project.description.map((part) => (typeof part === "string" ? part : part.text)).join("");
      expect(text.length).toBeGreaterThan(20);
      expect(text.length).toBeLessThan(130);
      if (project.preview) expect(existsSync(asset("projects", project.preview))).toBe(true);
    }
  });

  test("badges are achievements: stars worth showing, prizes, or numbers reached", () => {
    for (const project of projects) {
      for (const badge of project.badges) {
        if (typeof badge === "string") expect(badge).toMatch(/^[\d$~]/);
        else if ("stars" in badge) expect(badge.stars).toBeGreaterThanOrEqual(25);
        else if ("installs" in badge) expect(badge.installs).toMatch(/^\d/);
      }
    }
  });

  test("run newest first, so the CV reads down the years", () => {
    const years = projects.map((project) => project.year);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });
});


describe("previews", () => {
  test("each has its still and a line, opens another site, and its facts are numbers", () => {
    for (const preview of previews) {
      expect(existsSync(asset("previews", preview.file))).toBe(true);
      expect(hrefKind(preview.href)).toBe("external");
      expect(preview.line.length).toBeGreaterThan(0);
      for (const fact of preview.facts) expect(fact).toMatch(/^[\d$~<]/);
    }
  });

  test("are found by link, ignoring a trailing slash, and only for a link in the bio", () => {
    expect(previewFor("https://superwall.com/")?.name).toBe("Superwall");
    expect(previewFor("https://example.com")).toBeUndefined();
    const bioLinks = intro.flat().flatMap((part) => (typeof part === "string" || !("href" in part) ? [] : [part.href]));
    for (const preview of previews) expect(bioLinks).toContain(preview.href);
  });
});

describe("showsAllPostsLink", () => {
  test("the home page links to every post only once there are five", () => {
    expect(showsAllPostsLink(3)).toBe(false);
    expect(showsAllPostsLink(4)).toBe(false);
    expect(showsAllPostsLink(5)).toBe(true);
  });
});
