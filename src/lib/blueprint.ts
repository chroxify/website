/* The "grid" egg's inspector: the box under the pointer split the way a
   browser's inspector draws it, as rectangles in viewport pixels, with a
   label of its size and spacing. Pure, so it is tested without a page. */

export type Rect = { x: number; y: number; width: number; height: number };
export type Sides = { top: number; right: number; bottom: number; left: number };
export type Blueprint = { margin: Rect; border: Rect; content: Rect; name: string; label: string };

const grow = (rect: Rect, by: Sides, sign: 1 | -1): Rect => ({
  x: rect.x - sign * by.left,
  y: rect.y - sign * by.top,
  width: Math.max(0, rect.width + sign * (by.left + by.right)),
  height: Math.max(0, rect.height + sign * (by.top + by.bottom)),
});

const round = (value: number) => Math.round(value * 10) / 10;

/* Four sides as CSS shorthand: "8", "8 16", or all four. */
export function shorthand({ top, right, bottom, left }: Sides): string {
  const [t, r, b, l] = [top, right, bottom, left].map(round);
  if (t === r && r === b && b === l) return `${t}`;
  if (t === b && r === l) return `${t} ${r}`;
  return `${t} ${r} ${b} ${l}`;
}

const zero = (sides: Sides) => sides.top === 0 && sides.right === 0 && sides.bottom === 0 && sides.left === 0;

/* `rect` is the element's border box (getBoundingClientRect). */
export function blueprintBoxes(
  rect: Rect,
  { margin, padding, border }: { margin: Sides; padding: Sides; border: Sides },
  name: string,
): Blueprint {
  const content = grow(grow(rect, border, -1), padding, -1);
  const parts = [`${round(rect.width)} × ${round(rect.height)}`];
  if (!zero(padding)) parts.push(`padding ${shorthand(padding)}`);
  if (!zero(margin)) parts.push(`margin ${shorthand(margin)}`);
  return { margin: grow(rect, margin, 1), border: rect, content, name, label: parts.join(" · ") };
}
