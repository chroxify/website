/* Geometry for a sliding highlight: one surface behind a list that moves
   to the item under the pointer, as Shinsa's HoverHighlight does. Kept
   apart from the DOM so it can be tested. */

export type Box = { x: number; y: number; width: number; height: number };
type Rect = { left: number; top: number; width: number; height: number };

/* Where an item sits inside the list, in the list's own coordinates.
   Sub-pixel, so a row of a fractional height is never overshot. */
export function boxWithin(item: Rect, root: Rect): Box {
  return { x: item.left - root.left, y: item.top - root.top, width: item.width, height: item.height };
}

/* The scale that draws a pressed highlight in by a fixed inset on each
   side (the same 1px × 0.5px a button's fill gives), whatever the size
   of the row. An empty box does not scale. */
export function pressScale(box: Pick<Box, "width" | "height">, inset = { x: 1, y: 0.5 }): string {
  const sx = box.width > 0 ? Math.max(0, 1 - (2 * inset.x) / box.width) : 1;
  const sy = box.height > 0 ? Math.max(0, 1 - (2 * inset.y) / box.height) : 1;
  return `${round(sx)} ${round(sy)}`;
}

const round = (value: number) => Math.round(value * 10000) / 10000;

/* How long the surface takes to glide from one item to the next, in ms.
   Between two rows of one size it is the usual 200ms; when the shape
   changes a lot (the tall Superwall card down to a 32px row under it),
   the glide stretches toward 350ms, so the surface visibly reshapes on
   the way instead of snapping. */
export function glideMs(from: Box | null, to: Box, base = 200, max = 350): number {
  if (!from) return base;
  const tall = Math.max(from.height, to.height);
  const reshape = tall > 0 ? Math.abs(from.height - to.height) / tall : 0;
  const travel = Math.min(1, Math.hypot(to.x - from.x, to.y - from.y) / 160);
  return Math.round(base + (max - base) * Math.min(1, reshape * 1.4 + travel * 0.25));
}
