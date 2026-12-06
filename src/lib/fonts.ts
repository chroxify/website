/* What the shipped Areal files keep (scripts/fonts.ts writes them). The
   full fonts in fonts/ carry 612 characters, a slant axis and a DRKM axis;
   the site draws only Latin text at slant 0 and DRKM 0, so the subsets keep
   Areal's Latin set plus the few symbols the copy uses, and the weight axis
   alone. That takes Areal from 180 KB to about 60 KB, small enough to
   arrive before the first paint on a slow phone connection.
   src/content/fonts.test.ts fails when the copy uses a character Areal has
   but this list leaves out: add it here and run `bun run fonts`. */
export const AREAL_SUBSET =
  "U+20-7E, U+A0-AB, U+AE-B4, U+B6-137, U+139-148, U+14A-17E, U+2013-2014, U+2018-201A, U+201C-201E, " +
  "U+2020-2022, U+2026, U+2030, U+2039-203A, U+20AC, U+2122, U+2190-2193, U+2197, U+2212, U+2248";

/* The variation axes pinned away, at the values the site always uses. */
export const PINNED_AXES = { slnt: 0, DRKM: 0 } as const;

/* The code points a CSS unicode-range string covers. */
export function parseUnicodeRange(range: string): Set<number> {
  const points = new Set<number>();
  for (const part of range.split(",")) {
    const match = /^\s*U\+([0-9A-F]+)(?:-([0-9A-F]+))?\s*$/i.exec(part);
    if (!match) throw new Error(`Not a unicode-range part: "${part}"`);
    const start = Number.parseInt(match[1]!, 16);
    const end = match[2] ? Number.parseInt(match[2], 16) : start;
    if (end < start) throw new Error(`Range runs backwards: "${part}"`);
    for (let point = start; point <= end; point++) points.add(point);
  }
  return points;
}

/* The code points an uncompressed (sfnt) font maps to a glyph, read from
   its cmap's format 4 and format 12 subtables. */
export function readCmap(font: Uint8Array): Set<number> {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const tables = view.getUint16(4);
  let cmap = -1;
  for (let i = 0; i < tables; i++) {
    const record = 12 + i * 16;
    if (view.getUint32(record) === 0x636d6170) cmap = view.getUint32(record + 8);
  }
  if (cmap < 0) throw new Error("The font has no cmap table");
  const points = new Set<number>();
  const subtables = view.getUint16(cmap + 2);
  for (let i = 0; i < subtables; i++) {
    const at = cmap + view.getUint32(cmap + 4 + i * 8 + 4);
    const format = view.getUint16(at);
    if (format === 4) {
      const segments = view.getUint16(at + 6) / 2;
      const ends = at + 14;
      const starts = ends + segments * 2 + 2;
      const deltas = starts + segments * 2;
      const offsets = deltas + segments * 2;
      for (let s = 0; s < segments; s++) {
        const end = view.getUint16(ends + s * 2);
        const start = view.getUint16(starts + s * 2);
        const delta = view.getInt16(deltas + s * 2);
        const offset = view.getUint16(offsets + s * 2);
        for (let point = start; point <= end && point !== 0xffff; point++) {
          let glyph: number;
          if (offset === 0) glyph = (point + delta) & 0xffff;
          else {
            const raw = view.getUint16(offsets + s * 2 + offset + (point - start) * 2);
            glyph = raw === 0 ? 0 : (raw + delta) & 0xffff;
          }
          if (glyph !== 0) points.add(point);
        }
      }
    } else if (format === 12) {
      const groups = view.getUint32(at + 12);
      for (let g = 0; g < groups; g++) {
        const group = at + 16 + g * 12;
        const start = view.getUint32(group);
        const end = view.getUint32(group + 4);
        const glyph = view.getUint32(group + 8);
        for (let point = start; point <= end; point++) if (glyph + point - start !== 0) points.add(point);
      }
    }
  }
  return points;
}

/* The variation axis tags an sfnt font declares in its fvar table. */
export function readAxes(font: Uint8Array): string[] {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const tables = view.getUint16(4);
  for (let i = 0; i < tables; i++) {
    const record = 12 + i * 16;
    if (view.getUint32(record) !== 0x66766172) continue;
    const at = view.getUint32(record + 8);
    const axesAt = at + view.getUint16(at + 4);
    const count = view.getUint16(at + 8);
    const size = view.getUint16(at + 10);
    return Array.from({ length: count }, (_, a) =>
      String.fromCharCode(...font.subarray(axesAt + a * size, axesAt + a * size + 4)),
    );
  }
  return [];
}
