import { describe, expect, test } from "bun:test";
import {
  activeSection,
  followPin,
  landPin,
  languageLabel,
  mergeLines,
  noteArrow,
  noteOffset,
  readingLine,
  parseFenceMeta,
  snapValue,
  startPin,
  trackFraction,
} from "./logic";

const sections = [
  { id: "colour", top: 300 },
  { id: "type", top: 900 },
  { id: "motion", top: 1600 },
];

describe("activeSection", () => {
  const top = { y: 0, atBottom: false };
  test("nothing is current above the first heading", () => {
    expect(activeSection(sections, 120, top)).toBeNull();
  });

  test("the last heading to cross the line is current", () => {
    expect(activeSection(sections, 300, { y: 200, atBottom: false })).toBe("colour");
    expect(activeSection(sections, 1200, { y: 900, atBottom: false })).toBe("type");
    expect(activeSection(sections, 5000, { y: 1600, atBottom: false })).toBe("motion");
  });

  test("at the bottom of a scrolled page the last section is current", () => {
    expect(activeSection(sections, 1200, { y: 800, atBottom: true })).toBe("motion");
  });

  test("a page too short to scroll marks nothing while its headings sit below the line", () => {
    expect(activeSection(sections, 96, { y: 0, atBottom: true })).toBeNull();
  });

  test("a page too short to scroll still marks a heading that crossed the line", () => {
    const short = [
      { id: "what-it-is", top: 60 },
      { id: "what-i-did", top: 400 },
    ];
    expect(activeSection(short, 96, { y: 0, atBottom: true })).toBe("what-it-is");
  });

  test("a heading the index scrolled to is current as soon as it lands", () => {
    /* A jump lands a heading at the page's scroll padding (96px here);
       the section before it has scrolled away above. */
    const landed = [
      { id: "colour", top: -400 },
      { id: "hover", top: 96 },
      { id: "motion", top: 700 },
    ];
    expect(activeSection(landed, readingLine(96), { y: 1200, atBottom: false })).toBe("hover");
  });

  test("the next heading does not count until it reaches the line", () => {
    const between = [
      { id: "colour", top: 96 },
      { id: "type", top: readingLine(96) + 1 },
    ];
    expect(activeSection(between, readingLine(96), { y: 600, atBottom: false })).toBe("colour");
  });

  test("a page with no sections has none", () => {
    expect(activeSection([], 500, { y: 300, atBottom: true })).toBeNull();
  });
});

describe("languageLabel", () => {
  test("names the languages a reader knows", () => {
    expect(languageLabel("language-tsx")).toBe("TSX");
    expect(languageLabel("foo language-ts")).toBe("TypeScript");
    expect(languageLabel("language-fish")).toBe("Shell");
  });

  test("shows an unknown language as written, and plain text as none", () => {
    expect(languageLabel("language-rust")).toBe("rust");
    expect(languageLabel("language-text")).toBeNull();
    expect(languageLabel(undefined)).toBeNull();
  });
});

describe("parseFenceMeta", () => {
  test("reads a quoted or bare title", () => {
    expect(parseFenceMeta('title="button.tsx"')).toEqual({ "data-title": "button.tsx" });
    expect(parseFenceMeta("title='a b.ts' other")).toEqual({ "data-title": "a b.ts" });
    expect(parseFenceMeta("showLineNumbers title=styles.css")).toEqual({ "data-title": "styles.css" });
  });

  test("gives nothing without a title", () => {
    expect(parseFenceMeta(undefined)).toEqual({});
    expect(parseFenceMeta("subtitle=x")).toEqual({});
  });
});

describe("snapValue", () => {
  test("keeps a value in range", () => {
    expect(snapValue(-4, 0, 10, 1)).toBe(0);
    expect(snapValue(40, 0, 10, 1)).toBe(10);
  });

  test("lands on steps counted from the minimum", () => {
    expect(snapValue(5, 1, 10, 3)).toBe(4);
    expect(snapValue(6, 1, 10, 3)).toBe(7);
  });

  test("rounds away floating-point noise", () => {
    expect(snapValue(0.30000000000000004, 0, 1, 0.1)).toBe(0.3);
    expect(snapValue(0.35, 0, 1, 0.05)).toBe(0.35);
  });

  test("never steps past the maximum, and treats a bad number as the minimum", () => {
    expect(snapValue(10, 0, 10, 3)).toBe(9);
    expect(snapValue(Number.NaN, 2, 10, 1)).toBe(2);
  });
});

describe("trackFraction", () => {
  test("is how far along the track a value sits", () => {
    expect(trackFraction(5, 0, 10)).toBe(0.5);
    expect(trackFraction(-1, 0, 10)).toBe(0);
    expect(trackFraction(20, 0, 10)).toBe(1);
  });

  test("an empty range is full", () => {
    expect(trackFraction(3, 3, 3)).toBe(1);
  });
});

describe("section pin", () => {
  /* A click on "hover" glides the page from 0 down to 1200. */
  const glide = (ys: number[]) => {
    let pin: ReturnType<typeof followPin> = startPin("hover", 0, 1200);
    for (const y of ys) pin = pin && followPin(pin, y);
    return pin;
  };

  test("holds through the click's own glide and on landing", () => {
    expect(glide([140, 520, 980, 1190])?.id).toBe("hover");
    expect(glide([140, 520, 980, 1200])).toEqual({ id: "hover", target: 1200, last: 1200, landed: true });
  });

  test("a dragged scrollbar after landing releases it", () => {
    expect(glide([600, 1200, 1350])).toBeNull();
    expect(glide([600, 1200, 1100])).toBeNull();
  });

  test("a drag back up during the glide releases it", () => {
    expect(glide([400, 300])).toBeNull();
  });

  test("a drag past the target during the glide releases it", () => {
    expect(glide([900, 1500])).toBeNull();
  });

  test("a glide that stops short holds until the page moves again", () => {
    /* The page is too short to bring the heading to the top. */
    const short = landPin(startPin("last", 0, 1200), 900);
    expect(followPin(short, 900)?.id).toBe("last");
    expect(followPin(short, 870)).toBeNull();
  });

  test("a click on the section already at the top is landed at once", () => {
    const pin = startPin("hover", 1200, 1200);
    expect(pin.landed).toBe(true);
    expect(followPin(pin, 1240)).toBeNull();
  });
});

describe("noteArrow", () => {
  test("ends exactly at the target and its head meets there", () => {
    const { line, head } = noteArrow({ x: -8, y: 9 }, { x: -120, y: 40 });
    expect(line.startsWith("M-8 9C")).toBe(true);
    expect(line.endsWith(" -120 40")).toBe(true);
    expect(head).toContain("L-120 40L");
  });
  test("the head opens back along the line, toward the note", () => {
    const { head } = noteArrow({ x: 0, y: 0 }, { x: -100, y: 0 });
    const wings = [...head.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[1]));
    /* Both wing ends sit to the right of the tip, on the note's side. */
    expect(wings[0]!).toBeGreaterThan(-100);
    expect(wings[2]!).toBeGreaterThan(-100);
  });
  test("a target above the note still gets a head pointing at it", () => {
    const { line } = noteArrow({ x: -8, y: 9 }, { x: -40, y: -200 });
    expect(line.endsWith(" -40 -200")).toBe(true);
  });
  test("arriving down, the head opens upward: it points down into the target", () => {
    const { head } = noteArrow({ x: -8, y: 9 }, { x: -600, y: 30 }, "down");
    const ys = [...head.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2]));
    expect(ys[0]!).toBeLessThan(30);
    expect(ys[2]!).toBeLessThan(30);
  });
});

describe("noteArrow never draws a straight line", () => {
  const controls = (line: string) => [...line.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
  test("level with its target, the curve still sags, gently", () => {
    const [from, c1, c2, to] = controls(noteArrow({ x: -8, y: 10 }, { x: -200, y: 10 }).line);
    expect(c1!.y).toBeGreaterThan(from!.y);
    expect(c2!.y).toBeGreaterThan(to!.y);
    expect(c1!.y - from!.y).toBeLessThanOrEqual(12);
  });
  test("a short reach still sags", () => {
    const [from, c1] = controls(noteArrow({ x: -8, y: 10 }, { x: -20, y: 10 }).line);
    expect(c1!.y - from!.y).toBeGreaterThanOrEqual(6);
  });
});

describe("mergeLines", () => {
  test("joins rects on one line and keeps lines apart", () => {
    expect(
      mergeLines([
        { left: 10, top: 0, width: 30, height: 20 },
        { left: 40, top: 1, width: 20, height: 18 },
        { left: 0, top: 24, width: 50, height: 20 },
        { left: 70, top: 0, width: 0.5, height: 20 },
      ]),
    ).toEqual([
      { x: 10, y: 0, width: 50, height: 20 },
      { x: 0, y: 24, width: 50, height: 20 },
    ]);
  });
});

describe("noteOffset", () => {
  test("lines the note's first line up with the target", () => {
    expect(noteOffset(100, 160, 20)).toBe(50);
    expect(noteOffset(300, 120, 20)).toBe(-190);
  });
});
