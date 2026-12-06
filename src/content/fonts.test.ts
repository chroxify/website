import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { convert } from "fontverter";
import { AREAL_SUBSET, parseUnicodeRange, readAxes, readCmap } from "@/lib/fonts";

/* The shipped Areal files are subsets (scripts/fonts.ts). These tests keep
   them honest: no character the copy uses goes missing from them, and the
   files on disk match the list they were made from. */

const root = new URL("../..", import.meta.url).pathname;
const subset = parseUnicodeRange(AREAL_SUBSET);

async function cmapOf(path: string): Promise<Set<number>> {
  return readCmap(await convert(readFileSync(join(root, path)), "sfnt"));
}

/* Every file the site's text comes from: the content, the page and
   component code, the styles and the HTML shell. Tests are left out. */
function sources(dir: string): string[] {
  return readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((path) => /\.(mdx|tsx?|css|html)$/.test(path) && !/\.test\.tsx?$/.test(path))
    .map((path) => join(dir, path));
}

describe("parseUnicodeRange", () => {
  test("reads single points and ranges", () => {
    expect([...parseUnicodeRange("U+41, U+61-63")]).toEqual([0x41, 0x61, 0x62, 0x63]);
  });

  test("rejects a part that is not a range", () => {
    expect(() => parseUnicodeRange("U+41, 0x42")).toThrow(/0x42/);
    expect(() => parseUnicodeRange("U+63-61")).toThrow(/backwards/);
  });
});

describe("the Areal subset", () => {
  test("keeps every character the copy uses that Areal can draw", async () => {
    const full = await cmapOf("fonts/ABCArealVariable.woff2");
    const missing = new Map<string, string>();
    for (const path of [...sources("content"), ...sources("src"), "index.html"]) {
      for (const char of readFileSync(join(root, path), "utf8")) {
        const point = char.codePointAt(0)!;
        if (full.has(point) && !subset.has(point)) missing.set(char, path);
      }
    }
    /* A character here is drawn in the fallback font beside Areal: add it
       to AREAL_SUBSET in src/lib/fonts.ts and run `bun run fonts`. */
    expect([...missing].map(([char, path]) => `${char} (U+${char.codePointAt(0)!.toString(16)}) in ${path}`)).toEqual(
      [],
    );
  });

  for (const [shipped, original] of [
    ["src/assets/fonts/ABCAreal.woff2", "fonts/ABCArealVariable.woff2"],
    ["src/assets/fonts/ABCArealMono.woff2", "fonts/ABCArealMonoVariable.woff2"],
  ]) {
    test(`${shipped} holds exactly the listed characters Areal has`, async () => {
      const full = await cmapOf(original!);
      const expected = [...subset].filter((point) => full.has(point)).sort((a, b) => a - b);
      expect([...(await cmapOf(shipped!))].sort((a, b) => a - b)).toEqual(expected);
    });

    test(`${shipped} keeps the weight axis alone`, async () => {
      const font = await convert(readFileSync(join(root, shipped!)), "sfnt");
      expect(readAxes(font)).toEqual(["wght"]);
      expect(readAxes(await convert(readFileSync(join(root, original!)), "sfnt"))).toEqual(["wght", "slnt", "DRKM"]);
    });
  }
});
