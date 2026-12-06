import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { lazyPage, pageChunkFor } from "./lazy-page";

function Hello({ name }: { name: string }) {
  return <p>Hello {name}</p>;
}

describe("lazyPage", () => {
  test("a preloaded page renders on the first pass, as the prerender and hydration need", async () => {
    const Page = lazyPage(async () => Hello);
    await Page.preload();
    expect(renderToString(<Page name="you" />)).toBe("<p>Hello <!-- -->you</p>");
  });

  test("a page not loaded yet renders nothing rather than suspending", () => {
    const Page = lazyPage(async () => Hello);
    expect(renderToString(<Page name="you" />)).toBe("");
  });

  test("its chunk is fetched once, however often it is preloaded", async () => {
    let loads = 0;
    const Page = lazyPage(async () => {
      loads += 1;
      return Hello;
    });
    await Promise.all([Page.preload(), Page.preload()]);
    await Page.preload();
    expect(loads).toBe(1);
  });

  test("a chunk that fails rejects, so the caller can recover, and the next preload tries again", async () => {
    let attempts = 0;
    const Page = lazyPage(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("chunk gone");
      return Hello;
    });
    await expect(Page.preload()).rejects.toThrow("chunk gone");
    await Page.preload();
    expect(attempts).toBe(2);
    expect(renderToString(<Page name="again" />)).toBe("<p>Hello <!-- -->again</p>");
  });
});

describe("pageChunkFor", () => {
  test("the home page needs no chunk of its own", () => {
    expect(pageChunkFor("/")).toBeNull();
  });

  test("each page maps to the chunk its code lives in", () => {
    expect(pageChunkFor("/writing")).toBe("writing");
    expect(pageChunkFor("/writing/compaction-is-the-wrong-primitive")).toBe("writing");
    expect(pageChunkFor("/crafts")).toBe("crafts");
    expect(pageChunkFor("/crafts/folder")).toBe("crafts");
    expect(pageChunkFor("/work/teleport")).toBe("work");
    expect(pageChunkFor("/txt")).toBe("txt");
  });

  test("a path no page claims gets the 404 page's chunk", () => {
    expect(pageChunkFor("/work")).toBe("notFound");
    expect(pageChunkFor("/writing/a/b")).toBe("notFound");
    expect(pageChunkFor("/nope")).toBe("notFound");
  });
});
