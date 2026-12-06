import { describe, expect, test } from "bun:test";
import { intentPath, prefetchOnIntent } from "./prefetch";

const ORIGIN = "https://chroxify.com";
const link = (href: string | null, target = "") => ({
  closest: () => (href === null ? null : { getAttribute: () => href, target }),
});

describe("intentPath", () => {
  test("a link on this site gives its path", () => {
    expect(intentPath(link("/crafts/folder") as never, ORIGIN)).toBe("/crafts/folder");
    expect(intentPath(link("https://chroxify.com/writing/a#x") as never, ORIGIN)).toBe("/writing/a");
  });
  test("another site, a new tab, or no link at all gives nothing", () => {
    expect(intentPath(link("https://x.com/chroxify") as never, ORIGIN)).toBeNull();
    expect(intentPath(link("/crafts/folder", "_blank") as never, ORIGIN)).toBeNull();
    expect(intentPath(link(null) as never, ORIGIN)).toBeNull();
    expect(intentPath(null, ORIGIN)).toBeNull();
  });
});

describe("prefetchOnIntent", () => {
  function setup(prefetch: (path: string) => Promise<unknown>) {
    const handlers = new Map<string, (event: Event) => void>();
    prefetchOnIntent({ addEventListener: (type: string, fn: unknown) => handlers.set(type, fn as never) } as never, ORIGIN, prefetch);
    return (type: string, href: string) => handlers.get(type)?.({ target: link(href) } as unknown as Event);
  }

  test("fetches a path once, whichever way the reader reaches the link", () => {
    const asked: string[] = [];
    const fire = setup(async (path) => asked.push(path));
    fire("pointerover", "/crafts/folder");
    fire("focusin", "/crafts/folder");
    fire("touchstart", "/crafts/order");
    expect(asked).toEqual(["/crafts/folder", "/crafts/order"]);
  });

  test("a failed fetch is tried again on the next intent", async () => {
    let calls = 0;
    const fire = setup(() => {
      calls++;
      return Promise.reject(new Error("offline"));
    });
    fire("pointerover", "/crafts/folder");
    await Promise.resolve();
    await Promise.resolve();
    fire("pointerover", "/crafts/folder");
    expect(calls).toBe(2);
  });
});
