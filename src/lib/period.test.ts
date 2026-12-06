import { describe, expect, test } from "bun:test";
import { formatPeriod, formatPostDate, yearOf } from "./period";

describe("formatPeriod", () => {
  test("an ongoing period ends in Now", () => {
    expect(formatPeriod({ start: 2024, end: null })).toBe("2024 – Now");
  });

  test("a closed period shows both years", () => {
    expect(formatPeriod({ start: 2021, end: 2023 })).toBe("2021 – 2023");
  });

  test("a period within one year shows that year once", () => {
    expect(formatPeriod({ start: 2022, end: 2022 })).toBe("2022");
  });
});

describe("formatPostDate", () => {
  test("shows the short month and the year", () => {
    expect(formatPostDate("2024-07-08")).toBe("Jul 2024");
  });

  test("keeps the first of a month in that month in any time zone", () => {
    expect(formatPostDate("2025-01-01")).toBe("Jan 2025");
  });

  test("returns anything that is not an ISO date unchanged", () => {
    expect(formatPostDate("soon")).toBe("soon");
    expect(formatPostDate("2024-13-45")).toBe("2024-13-45");
  });
});

describe("yearOf", () => {
  test("is the year of an ISO day, and anything else unchanged", () => {
    expect(yearOf("2025-09-01")).toBe("2025");
    expect(yearOf("soon")).toBe("soon");
  });
});
