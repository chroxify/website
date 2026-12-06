import { expect, test } from "bun:test";
import { pageTitle, SITE_NAME } from "./title";

test("pageTitle puts the page first and the name after, or the name alone", () => {
  expect(pageTitle("Writing")).toBe(`Writing · ${SITE_NAME}`);
  expect(pageTitle()).toBe(SITE_NAME);
  expect(pageTitle("")).toBe(SITE_NAME);
});
