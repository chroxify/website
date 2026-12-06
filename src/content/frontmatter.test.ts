import { describe, expect, test } from "bun:test";
import { FrontmatterError, parseMeta } from "./frontmatter";

const post = { slug: "hello", title: "Hello", description: "A first post.", date: "2026-12-04" };

describe("parseMeta", () => {
  test("reads a post and defaults draft to false", () => {
    expect(parseMeta("posts", "hello", post)).toEqual({ ...post, kind: "posts", draft: false });
  });

  test("keeps draft: true", () => {
    expect(parseMeta("posts", "hello", { ...post, draft: true }).draft).toBe(true);
  });

  test("turns a YAML date into its day", () => {
    expect(parseMeta("posts", "hello", { ...post, date: new Date("2024-05-12T00:00:00Z") }).date).toBe("2024-05-12");
  });

  test("reads a craft's still, its wide flag and its optional dark still", () => {
    const square = parseMeta("crafts", "hello", { ...post, image: "hello.webp" });
    expect(square).toEqual({ ...post, kind: "crafts", draft: false, image: "hello.webp", wide: false });
    expect("darkImage" in square).toBe(false);
    const wide = parseMeta("crafts", "hello", { ...post, image: "a.webp", wide: true, darkImage: "a-dark.webp" });
    expect(wide.wide).toBe(true);
    expect(wide.darkImage).toBe("a-dark.webp");
  });

  test("a craft needs its still", () => {
    expect(() => parseMeta("crafts", "hello", post)).toThrow("content/crafts/hello.mdx: `image`");
    expect(() => parseMeta("crafts", "hello", { ...post, image: "a.webp", darkImage: "" })).toThrow("`darkImage`");
    expect(() => parseMeta("crafts", "hello", { ...post, image: "a.webp", wide: "yes" })).toThrow("`wide`");
  });

  test("names the file and the field when one is missing or wrong", () => {
    expect(() => parseMeta("posts", "hello", { ...post, title: "" })).toThrow("content/posts/hello.mdx: `title`");
    expect(() => parseMeta("posts", "hello", { ...post, date: "4 Dec 2026" })).toThrow("`date` must be a day");
    expect(() => parseMeta("posts", "hello", { ...post, date: "2026-13-45" })).toThrow(FrontmatterError);
    expect(() => parseMeta("posts", "hello", { ...post, draft: "yes" })).toThrow("`draft` must be true or false");
    expect(() => parseMeta("posts", "hello", undefined)).toThrow("missing frontmatter");
  });

  test("the slug must be a clean slug and match the file name", () => {
    expect(() => parseMeta("posts", "hello", { ...post, slug: "Hello World" })).toThrow("lower-case words");
    expect(() => parseMeta("posts", "other", post)).toThrow('the file is named "other"');
  });

  test("reads a case study's own fields", () => {
    const meta = parseMeta("work", "hello", {
      ...post,
      company: "Superwall",
      type: "Marketing site",
      role: "Design engineering",
      sample: true,
    });
    expect(meta).toMatchObject({ kind: "work", company: "Superwall", sample: true });
  });

  test("a case study needs its company, type and role", () => {
    expect(() => parseMeta("work", "hello", post)).toThrow("`company`");
    expect(() => parseMeta("work", "hello", { ...post, company: "S", role: "R" })).toThrow("`type`");
    expect(() => parseMeta("work", "hello", { ...post, company: "S", type: "T" })).toThrow("`role`");
  });
});
