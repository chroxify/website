/* A wrapped title's box is as wide as the space it wraps in, not as its
   text, so the dots after it (Leader) would start in the empty space at
   the end of its first line. `hugWidth` reads the title's line boxes and
   returns the width of its widest line, which the row then gives the
   title, so the dots start right where its first line breaks. A title on
   one line already hugs its text: that returns null and the box is left
   alone. */

export type LineRect = { top: number; left: number; right: number };

/* Fragments whose tops are this close sit on the same line (a link and
   the text around it on one line can differ by a pixel). */
const SAME_LINE = 2;

export function hugWidth(rects: readonly LineRect[]): number | null {
  const fragments = rects.filter((rect) => rect.right > rect.left);
  if (fragments.length === 0) return null;
  const tops: number[] = [];
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  for (const rect of fragments) {
    if (!tops.some((top) => Math.abs(top - rect.top) <= SAME_LINE)) tops.push(rect.top);
    left = Math.min(left, rect.left);
    right = Math.max(right, rect.right);
  }
  if (tops.length < 2) return null;
  /* Rounded up, so sub-pixel text never wraps one word further. */
  return Math.ceil(right - left);
}
