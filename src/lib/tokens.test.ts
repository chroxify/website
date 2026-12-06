import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { allTokens, colorGroups, layout, radii, typeScale } from "./tokens";

const css = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");

/* Every custom property the stylesheet declares, comments stripped. */
const declared = new Set(
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[a-z0-9-]+)\s*:/g)].flatMap((match) => match[1] ?? []),
);

describe("the token catalogue", () => {
  test("lists only tokens that tokens.css declares", () => {
    const missing = allTokens().filter((name) => !declared.has(name));
    expect(missing).toEqual([]);
  });

  test("lists every layout token tokens.css declares", () => {
    const listed = new Set(layout.map((token) => token.name));
    const unlisted = [...declared].filter((name) => /^--(measure|gutter|header-|space-)/.test(name) && !listed.has(name));
    expect(unlisted).toEqual([]);
  });

  test("lists every colour, radius and font size tokens.css declares", () => {
    const listed = new Set([
      ...colorGroups.flatMap((group) => group.tokens.map((token) => token.name)),
      ...radii.map((token) => token.name),
      ...typeScale.map((size) => size.name),
    ]);
    const catalogued = /^--(background|bg-|fg-|primary-(?!foreground)|radius-|text-[0-9a-z]+$)/;
    const unlisted = [...declared].filter((name) => catalogued.test(name) && !listed.has(name));
    expect(unlisted).toEqual([]);
  });

  test("lists the type scale from largest to smallest, with the px tokens.css sets", () => {
    const px = (name: string) => {
      const value = css.match(new RegExp(`${name}:\\s*([0-9.]+)rem;`))?.[1];
      return Number(value) * 16;
    };
    const sizes = typeScale.map((size) => px(size.name));
    expect(sizes.every((size) => size > 0)).toBe(true);
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    for (const size of typeScale) {
      expect(size.metrics).toBe(`${px(size.name)} / ${px(`${size.name}--line-height`)}`);
    }
  });
});

/* The browser chrome should match the page. Convert `--background` from
   tokens.css (oklch inside light-dark()) to sRGB hex the way a browser does. */
function oklchToHex(L: number, C: number, h: number): string {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const byte = (x: number) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${rgb.map(byte).join("")}`;
}

test("the browser chrome colours in index.html are the page background in each scheme", () => {
  const match = css.match(/--background:\s*light-dark\(oklch\(([^)]*)\),\s*oklch\(([^)]*)\)\)/);
  expect(match).not.toBeNull();
  const [light, dark] = [match?.[1], match?.[2]].map((v) => {
    const [L = 0, C = 0, h = 0] = (v ?? "").trim().split(/\s+/).map(Number);
    return oklchToHex(L, C, h);
  });
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const meta = (scheme: string) =>
    html.match(new RegExp(`name="theme-color" media="\\(prefers-color-scheme: ${scheme}\\)" content="(#[0-9a-f]{6})"`))?.[1];
  expect(meta("light")).toBe(light);
  expect(meta("dark")).toBe(dark);
});
