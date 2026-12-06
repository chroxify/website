import { describe, expect, test } from "bun:test";
import { cx } from "./cx";
import { hrefKind, mailtoAddress } from "./href";

describe("hrefKind", () => {
  test("a path on this site is a route", () => {
    expect(hrefKind("/")).toBe("route");
    expect(hrefKind("/design")).toBe("route");
    expect(hrefKind("/writing/a-post#notes")).toBe("route");
  });

  test("another site is external, with or without a scheme", () => {
    expect(hrefKind("https://shinsa.dev")).toBe("external");
    expect(hrefKind("http://example.com/a")).toBe("external");
    expect(hrefKind("HTTPS://EXAMPLE.COM")).toBe("external");
    expect(hrefKind("//cdn.example.com/x.js")).toBe("external");
  });

  test("mail, phone and on-page anchors are left to the browser", () => {
    expect(hrefKind("mailto:hi@example.com")).toBe("other");
    expect(hrefKind("tel:+4930123")).toBe("other");
    expect(hrefKind("#colour")).toBe("other");
    expect(hrefKind("")).toBe("other");
  });
});

describe("cx", () => {
  test("joins the classes that are set and skips the rest", () => {
    expect(cx("a", false, "b", null, undefined, "", "c")).toBe("a b c");
    expect(cx()).toBe("");
  });
});

describe("mailtoAddress", () => {
  test("reads the address of a mailto link, without its query", () => {
    expect(mailtoAddress("mailto:chroxify@gmail.com")).toBe("chroxify@gmail.com");
    expect(mailtoAddress("MAILTO:a%2Bb@c.d?subject=Hi")).toBe("a+b@c.d");
  });

  test("is undefined for any other link", () => {
    expect(mailtoAddress("https://x.com/chroxify")).toBeUndefined();
    expect(mailtoAddress("mailto:")).toBeUndefined();
  });
});
