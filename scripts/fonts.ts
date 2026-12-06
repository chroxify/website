/* Writes the Areal files the site ships from the full fonts in fonts/:
   the weight axis alone (slant and DRKM pinned at 0, where the site always
   draws them) and only the characters in AREAL_SUBSET (src/lib/fonts.ts).
   Run `bun run fonts` after adding a character there; fonts.test.ts fails
   until the shipped files match the list. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error subset-font ships no types
import subsetFont from "subset-font";
import { AREAL_SUBSET, PINNED_AXES, parseUnicodeRange } from "../src/lib/fonts.ts";

const root = join(import.meta.dirname, "..");
const text = String.fromCodePoint(...parseUnicodeRange(AREAL_SUBSET));

for (const [source, target] of [
  ["ABCArealVariable.woff2", "ABCAreal.woff2"],
  ["ABCArealMonoVariable.woff2", "ABCArealMono.woff2"],
] as const) {
  const full = readFileSync(join(root, "fonts", source));
  const subset: Buffer = await subsetFont(full, text, {
    targetFormat: "woff2",
    variationAxes: PINNED_AXES,
    /* Keep the name table whole: the licence and copyright notices stay with the file. */
    preserveNameIds: Array.from({ length: 26 }, (_, id) => id),
  });
  writeFileSync(join(root, "src", "assets", "fonts", target), subset);
  console.log(`${target}: ${(full.length / 1024).toFixed(0)} KB → ${(subset.length / 1024).toFixed(0)} KB`);
}
