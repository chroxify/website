import { describe, expect, test } from "bun:test";
import { berlinTime, msToNextSecond, timeIn, zoneLabel } from "./clock";

describe("berlinTime", () => {
  test("winter is UTC+1 and labelled CET", () => {
    expect(berlinTime(new Date("2026-01-15T11:04:09Z"))).toEqual({
      hours: "12",
      minutes: "04",
      seconds: "09",
      zone: "CET",
    });
  });

  test("summer is UTC+2 and labelled CEST", () => {
    expect(berlinTime(new Date("2026-07-01T21:59:59Z"))).toEqual({
      hours: "23",
      minutes: "59",
      seconds: "59",
      zone: "CEST",
    });
  });

  test("midnight reads 00, never 24", () => {
    expect(berlinTime(new Date("2026-12-01T23:00:00Z")).hours).toBe("00");
    expect(berlinTime(new Date("2026-06-30T22:00:30Z"))).toMatchObject({ hours: "00", seconds: "30" });
  });

  test("the clocks go forward and back on the right instants", () => {
    /* 29 March 2026, 01:00 UTC: 02:00 CET becomes 03:00 CEST. */
    expect(berlinTime(new Date("2026-03-29T00:59:59Z"))).toMatchObject({ hours: "01", zone: "CET" });
    expect(berlinTime(new Date("2026-03-29T01:00:00Z"))).toMatchObject({ hours: "03", zone: "CEST" });
    /* 25 October 2026, 01:00 UTC: 03:00 CEST becomes 02:00 CET. */
    expect(berlinTime(new Date("2026-10-25T00:59:59Z"))).toMatchObject({ hours: "02", zone: "CEST" });
    expect(berlinTime(new Date("2026-10-25T01:00:00Z"))).toMatchObject({ hours: "02", zone: "CET" });
  });

  test("every part is two digits, so the clock never changes width", () => {
    const { hours, minutes, seconds } = berlinTime(new Date("2026-02-03T04:05:06Z"));
    expect([hours, minutes, seconds]).toEqual(["05", "05", "06"]);
  });
});

describe("zoneLabel", () => {
  test("names the two Berlin offsets and passes anything else through", () => {
    expect(zoneLabel("GMT+1")).toBe("CET");
    expect(zoneLabel("GMT+2")).toBe("CEST");
    expect(zoneLabel("GMT+3")).toBe("GMT+3");
  });
});

describe("msToNextSecond", () => {
  test("waits until just after the next whole second", () => {
    expect(msToNextSecond(10_000)).toBe(1005);
    expect(msToNextSecond(10_250)).toBe(755);
    expect(msToNextSecond(10_999)).toBe(6);
  });

  test("the slack is adjustable", () => {
    expect(msToNextSecond(10_400, 0)).toBe(600);
  });
});

test("timeIn reads another zone, with its short name", () => {
  expect(timeIn(new Date("2026-01-15T11:04:09Z"), "America/New_York")).toEqual({
    hours: "06",
    minutes: "04",
    seconds: "09",
    zone: "EST",
  });
});
