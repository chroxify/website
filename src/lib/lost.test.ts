import { expect, test } from "bun:test";
import { CHANNELS, channel, channelForKey, LUCKY, luckyPick, NO_SIGNAL, osd, remoteKey, swipeStep, TEST_CARD, tune } from "./lost";

test("the dial runs from no signal to the pages and round again", () => {
  expect(tune(NO_SIGNAL, 1)).toBe(1);
  expect(tune(1, 1)).toBe(2);
  expect(tune(5, 1)).toBe(NO_SIGNAL);
  expect(tune(NO_SIGNAL, -1)).toBe(5);
});

test("the test card hides one turn below the first page", () => {
  expect(tune(1, -1)).toBe(TEST_CARD);
  expect(tune(TEST_CARD, -1)).toBe(NO_SIGNAL);
  expect(tune(TEST_CARD, 1)).toBe(1);
});

test("a digit goes straight to its channel", () => {
  expect(channelForKey("3")).toBe(3);
  expect(channelForKey("0")).toBe(TEST_CARD);
  expect(channelForKey("9")).toBeNull();
  expect(channelForKey("a")).toBeNull();
});

test("every page channel leads somewhere, and the display pads its number", () => {
  for (const entry of CHANNELS) {
    if (entry.number !== NO_SIGNAL && entry.number !== TEST_CARD) expect(entry.path).toStartWith("/");
  }
  expect(channel(2).name).toBe("Writing");
  expect(channel(77).number).toBe(NO_SIGNAL);
  expect(osd(3)).toBe("CH 03");
  expect(osd(NO_SIGNAL)).toBe("CH 404");
});

test("the arrows, + and − and the digits work the remote; other keys are left alone", () => {
  expect(remoteKey("ArrowUp")).toEqual({ kind: "tune", step: 1 });
  expect(remoteKey("+")).toEqual({ kind: "tune", step: 1 });
  expect(remoteKey("=")).toEqual({ kind: "tune", step: 1 });
  expect(remoteKey("ArrowLeft")).toEqual({ kind: "tune", step: -1 });
  expect(remoteKey("-")).toEqual({ kind: "tune", step: -1 });
  expect(remoteKey("Enter")).toEqual({ kind: "watch" });
  expect(remoteKey("3")).toEqual({ kind: "channel", number: 3 });
  expect(remoteKey("9")).toBeNull();
  expect(remoteKey("a")).toBeNull();
});

test("R and ? try the lucky channel, which the display names", () => {
  expect(remoteKey("r")).toEqual({ kind: "lucky" });
  expect(remoteKey("?")).toEqual({ kind: "lucky" });
  expect(osd(LUCKY)).toBe("LUCKY");
});

test("the lucky channel picks a page at random, never the one on screen twice in a row", () => {
  const pages = [{ path: "/a" }, { path: "/b" }, { path: "/c" }];
  expect(luckyPick(pages, null, () => 0)).toEqual({ path: "/a" });
  expect(luckyPick(pages, null, () => 0.99)).toEqual({ path: "/c" });
  expect(luckyPick(pages, "/a", () => 0)).toEqual({ path: "/b" });
  for (let i = 0; i < 20; i += 1) expect(luckyPick(pages, "/b", Math.random)?.path).not.toBe("/b");
  expect(luckyPick([{ path: "/only" }], "/only", () => 0.5)).toEqual({ path: "/only" });
  expect(luckyPick([], null)).toBeNull();
});

test("a swipe across the glass turns the dial like a carousel; up and down are the page's", () => {
  expect(swipeStep("left")).toBe(1);
  expect(swipeStep("right")).toBe(-1);
  expect(swipeStep("up")).toBeNull();
  expect(swipeStep("down")).toBeNull();
  expect(swipeStep(null)).toBeNull();
});
