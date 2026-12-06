import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { fetchEntry, preloadEntry, useEntry } from "./use-entry";

function body(text: string) {
  const Body = () => <p>{text}</p>;
  return { default: Body, headings: [] };
}

function Page({ source }: { source: Parameters<typeof useEntry>[0] }) {
  const { entry } = useEntry(source);
  const Body = entry?.default;
  return Body ? <Body /> : <div aria-busy />;
}

test("a body not loaded yet renders the placeholder", () => {
  const source = { load: async () => body("never") };
  expect(renderToString(<Page source={source} />)).toBe('<div aria-busy="true"></div>');
});

test("a preloaded body renders on the first pass, as the prerender and hydration need", async () => {
  let loads = 0;
  const source = {
    load: async () => {
      loads += 1;
      return body("Hello");
    },
  };
  await preloadEntry(source);
  await preloadEntry(source);
  expect(loads).toBe(1);
  expect(renderToString(<Page source={source} />)).toBe("<p>Hello</p>");
});

test("a body fetched on navigation is kept, so the next visit draws it at once", async () => {
  const source = { load: async () => body("Kept") };
  expect(await fetchEntry(source, () => false)).toMatchObject({ status: "ready" });
  expect(renderToString(<Page source={source} />)).toBe("<p>Kept</p>");
});

test("a missing chunk reloads the page once, then reports failed", async () => {
  const source = { load: () => Promise.reject(new TypeError("Failed to fetch dynamically imported module")) };
  expect(await fetchEntry(source, () => true)).toEqual({ status: "reloading" });
  expect(await fetchEntry(source, () => false)).toEqual({ status: "failed" });
});

test("a body that failed is not cached, so a later try can still load it", async () => {
  let fail = true;
  const source = {
    load: async () => {
      if (fail) throw new Error("offline");
      return body("Back");
    },
  };
  await fetchEntry(source, () => false);
  expect(renderToString(<Page source={source} />)).toBe('<div aria-busy="true"></div>');
  fail = false;
  await fetchEntry(source, () => false);
  expect(renderToString(<Page source={source} />)).toBe("<p>Back</p>");
});

test("a body prefetched before the click draws whole on the first render, with nothing to ease in", async () => {
  const source = { load: async () => body("Ready") };
  await preloadEntry(source);
  function Probe() {
    const { entry, late } = useEntry(source);
    return <p>{`${entry ? "body" : "empty"} ${late ? "late" : "on time"}`}</p>;
  }
  expect(renderToString(<Probe />)).toBe("<p>body on time</p>");
});
