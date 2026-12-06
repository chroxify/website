/* The decisions behind the article pieces, kept apart from React so they
   are tested on their own. */

/* Which section the reader is in. A section is current once its heading
   has crossed `line` (a little below the header), and the last one whose
   heading has crossed wins. Above the first heading nothing is current.
   At the very bottom of a page the reader scrolled, the last section is
   current even if its heading never reached the line, or a short last
   section would never be marked. A page too short to scroll sits at its
   top and its bottom at once: there nothing is marked until a heading
   crosses the line, since the reader is still at the start. */
/* How far under the page's scroll padding a heading may sit and still
   count as the section being read. A jump lands a heading exactly at the
   padding, so it is current at once; the next heading, a section away,
   is not. */
export const READING_SLACK = 24;

export function readingLine(scrollPadding: number): number {
  return scrollPadding + READING_SLACK;
}

export function activeSection(
  sections: { id: string; top: number }[],
  line: number,
  scroll: { y: number; atBottom: boolean },
): string | null {
  if (sections.length === 0) return null;
  if (scroll.atBottom && scroll.y > 0) return sections[sections.length - 1]?.id ?? null;
  let current: string | null = null;
  for (const section of sections) {
    if (section.top <= line) current = section.id;
    else break;
  }
  return current;
}

/* A fence's language as a reader would name it, for the code block's
   label. A language not listed is shown as written; plain text has none. */
const LANGUAGES: Record<string, string> = {
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  javascript: "JavaScript",
  jsx: "JSX",
  css: "CSS",
  html: "HTML",
  json: "JSON",
  jsonc: "JSON",
  md: "Markdown",
  mdx: "MDX",
  sh: "Shell",
  bash: "Shell",
  fish: "Shell",
  glsl: "GLSL",
};

/* A click in the section index pins its entry while the page glides to
   it. The pin follows the glide: each scroll that brings the page nearer
   the target, or lands on it, is the click's own. Any other scroll is the
   reader's, however it was made (wheel, touch, keys, a dragged scrollbar,
   find-in-page), and releases the pin: one that moves away from the target
   during the glide, or any movement at all once the glide has landed. */
export type SectionPin = { id: string; target: number; last: number; landed: boolean };

const PIN_SLACK = 1;

export function startPin(id: string, from: number, target: number): SectionPin {
  const landed = Math.abs(from - target) <= PIN_SLACK;
  return { id, target, last: from, landed };
}

export function followPin(pin: SectionPin, y: number): SectionPin | null {
  if (pin.landed) return Math.abs(y - pin.last) <= PIN_SLACK ? pin : null;
  const now = Math.abs(y - pin.target);
  if (now <= PIN_SLACK) return { ...pin, last: y, landed: true };
  /* Further from the target, or across it: the glide never overshoots. */
  const crossed = Math.sign(y - pin.target) !== Math.sign(pin.last - pin.target);
  if (crossed || now > Math.abs(pin.last - pin.target) + PIN_SLACK) return null;
  return { ...pin, last: y };
}

/* The glide ended (scrollend) short of the target, such as a target the
   page is too short to bring to the top: from here on it holds still. */
export function landPin(pin: SectionPin, y: number): SectionPin {
  return { ...pin, last: y, landed: true };
}

export function languageLabel(className: string | undefined): string | null {
  const match = /(?:^|\s)language-([\w+-]+)/.exec(className ?? "");
  const language = match?.[1]?.toLowerCase();
  if (!language || language === "text" || language === "plaintext") return null;
  return LANGUAGES[language] ?? language;
}

/* The words after a fence's language, as attributes on its <pre>:
   ```tsx title="button.tsx" becomes data-title="button.tsx". Only `title`
   is read; anything else is left for later. */
export function parseFenceMeta(meta: string | undefined): Record<string, string> {
  const match = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)'|(\S+))/.exec(meta ?? "");
  const title = match?.[1] ?? match?.[2] ?? match?.[3];
  return title ? { "data-title": title } : {};
}

/* A slider's value kept inside its range and on its step, counted from
   `min` so a range like 1 to 10 by 3 lands on 1, 4, 7, 10. The rounding
   to the step's own decimals keeps 0.1 + 0.2 from showing as
   0.30000000000000004. */
export function snapValue(value: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(value)) return min;
  const clamped = Math.min(max, Math.max(min, value));
  if (step <= 0) return clamped;
  const snapped = min + Math.round((clamped - min) / step) * step;
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number(Math.min(max, snapped).toFixed(decimals));
}

/* How far along its track a value sits, from 0 to 1, for the slider's
   filled part. An empty range counts as full. */
export function trackFraction(value: number, min: number, max: number): number {
  if (max <= min) return 1;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/* A margin note's hand-drawn arrow, from the note's edge (`from`) to the
   exact point it explains (`to`), both in the note's own coordinates. It
   leaves the note heading left and always arrives heading into its
   target: level from the right for words at a line's end (`arrive`
   "left"), or curving over and down onto an element in a demo ("down"),
   however far apart the two are. The head is two short strokes along the
   direction it arrives in. */
export type Point = { x: number; y: number };

export function noteArrow(from: Point, to: Point, arrive: "left" | "down" = "left"): { line: string; head: string } {
  const dx = to.x - from.x;
  const reach = Math.max(12, Math.abs(dx) * 0.45);
  /* Never a straight line: the stroke always sags a little, like a hand
     drawing it, however level the note and its target are. Down, and only
     a few pixels, so it stays in the gap under the line it points at
     instead of crossing the line above, which usually runs further right. */
  const sag = Math.max(6, Math.min(12, Math.abs(dx) * 0.06));
  const c1 = { x: from.x - reach, y: from.y + sag };
  const c2 =
    arrive === "down"
      ? { x: to.x, y: to.y - Math.max(14, Math.min(60, Math.abs(to.y - from.y) * 0.6 + 18)) }
      : { x: to.x + Math.max(10, Math.abs(dx) * 0.35), y: to.y + sag * 0.6 };
  const angle = Math.atan2(to.y - c2.y, to.x - c2.x);
  const size = 5;
  const spread = 0.5;
  const wing = (side: number) => {
    const a = angle + Math.PI + side * spread;
    return `${round(to.x + Math.cos(a) * size)} ${round(to.y + Math.sin(a) * size)}`;
  };
  return {
    line: `M${round(from.x)} ${round(from.y)}C${round(c1.x)} ${round(c1.y)} ${round(c2.x)} ${round(c2.y)} ${round(to.x)} ${round(to.y)}`,
    head: `M${wing(-1)}L${round(to.x)} ${round(to.y)}L${wing(1)}`,
  };
}

const round = (value: number) => Math.round(value * 10) / 10;

/* Where a note sits against what it explains: its top lines up with the
   target's middle, less the half line that puts the target beside the
   note's first line. */
export function noteOffset(noteTop: number, targetMiddle: number, firstLine: number): number {
  return Math.round(targetMiddle - noteTop - firstLine / 2);
}

/* Line boxes from a range's client rects: rects on the same line (their
   middles within 2px) join into one, left to right; slivers drop out. */
export function mergeLines(rects: readonly { left: number; top: number; width: number; height: number }[]): {
  x: number;
  y: number;
  width: number;
  height: number;
}[] {
  const lines: { x: number; y: number; right: number; height: number }[] = [];
  for (const rect of rects) {
    if (rect.width < 1) continue;
    const middle = rect.top + rect.height / 2;
    const line = lines.find((l) => Math.abs(l.y + l.height / 2 - middle) < 2);
    if (line) {
      line.right = Math.max(line.right, rect.left + rect.width);
      line.x = Math.min(line.x, rect.left);
    } else lines.push({ x: rect.left, y: rect.top, right: rect.left + rect.width, height: rect.height });
  }
  return lines.map((l) => ({ x: l.x, y: l.y, width: l.right - l.x, height: l.height }));
}
