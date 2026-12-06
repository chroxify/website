import { describe, expect, test } from "bun:test";
import { domainOf } from "./domain";

describe("domainOf", () => {
  test("shows the host without www, and the repo path for GitHub", () => {
    expect(domainOf("https://typefit.chroxify.com")).toBe("typefit.chroxify.com");
    expect(domainOf("https://www.example.com/a/b")).toBe("example.com");
    expect(domainOf("https://github.com/chroxify/sherlock-web/")).toBe("github.com/chroxify/sherlock-web");
  });
});
