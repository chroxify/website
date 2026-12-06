import { describe, expect, test } from "bun:test";
import { countryName, ordinal, parseVisitor, visitorLine, hereFromQuery, parseHere } from "./visitor";

describe("ordinal", () => {
  test("takes st, nd and rd, but th for the teens", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111, 112].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st", "111th", "112th",
    ]);
  });
  test("groups thousands", () => {
    expect(ordinal(12345)).toBe("12,345th");
  });
});

test("countryName names a code and leaves anything else alone", () => {
  expect(countryName("DE")).toBe("Germany");
  expect(countryName("T1")).toBe("T1");
  expect(countryName("")).toBe("");
});

describe("visitorLine", () => {
  test("names the city and country, then the count", () => {
    expect(visitorLine({ city: "Berlin", country: "DE", visits: 12345 })).toBe("Last visitor from Berlin, Germany, the 12,345th");
  });
  test("keeps what is known of the place", () => {
    expect(visitorLine({ city: "Unknown", country: "FR", visits: 2 })).toBe("Last visitor from France, the 2nd");
    expect(visitorLine({ city: "", country: "", visits: 3 })).toBe("Last visitor was the 3rd");
  });
});

describe("parseVisitor", () => {
  test("reads the Worker's answer", () => {
    expect(parseVisitor({ visitor: { city: "Berlin", country: "DE", visits: 9 } })).toEqual({ city: "Berlin", country: "DE", visits: 9 });
  });
  test("is null for no visitor or a malformed answer", () => {
    expect(parseVisitor({ visitor: null })).toBeNull();
    expect(parseVisitor(null)).toBeNull();
    expect(parseVisitor("<html>")).toBeNull();
    expect(parseVisitor({ visitor: { visits: "9" } })).toBeNull();
    expect(parseVisitor({ visitor: { visits: 0 } })).toBeNull();
  });
  test("fills a missing place with nothing", () => {
    expect(parseVisitor({ visitor: { visits: 4 } })).toEqual({ city: "", country: "", visits: 4 });
  });
});

test("parseHere keeps sane coordinates only", () => {
  expect(parseHere({ you: { city: "Paris", lat: 48.86, lon: 2.35 } })).toEqual({ city: "Paris", lat: 48.86, lon: 2.35 });
  expect(parseHere({ you: null })).toBeNull();
  expect(parseHere({ you: { lat: "1", lon: 2 } })).toBeNull();
  expect(parseHere({ you: { lat: 95, lon: 2 } })).toBeNull();
  expect(parseHere(null)).toBeNull();
});

test("hereFromQuery reads ?you=lat,lon", () => {
  expect(hereFromQuery("?you=40.71,-74.01")).toEqual({ city: "", lat: 40.71, lon: -74.01 });
  expect(hereFromQuery("?you=x")).toBeNull();
  expect(hereFromQuery("")).toBeNull();
});
