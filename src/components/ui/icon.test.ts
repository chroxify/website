import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ICON_PATHS } from "./icon-paths";

const SRC = join(import.meta.dir, "../..");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry) && !entry.endsWith(".test.ts") && entry !== "icon-paths.ts" ? [path] : [];
  });
}

describe("icons", () => {
  test("every icon name used in the code has generated paths", () => {
    const used = new Set<string>();
    for (const file of sources(SRC)) {
      for (const match of readFileSync(file, "utf8").matchAll(/["'](Icon[A-Z][A-Za-z0-9]*)["']/g)) {
        used.add(match[1] as string);
      }
    }
    const missing = [...used].filter((name) => !(name in ICON_PATHS));
    expect(missing).toEqual([]);
  });

  test("generated icons are stroked in the current colour and carry no ids", () => {
    for (const markup of Object.values(ICON_PATHS)) {
      expect(markup).toContain("currentColor");
      expect(markup).not.toMatch(/\bid=/);
    }
  });
});
