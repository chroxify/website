import type { Hobby } from "@/content/home";

/* The hobbies hovered this visit. True once all three have been: that
   finds the Hobbies egg. */
const seen = new Set<Hobby>();
export function hobbySeen(hobby: Hobby, into: Set<Hobby> = seen): boolean {
  into.add(hobby);
  return into.size >= 3;
}

type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };

/* The hand-drawn arrow from the words up to the contact links: it leaves
   from under the end of the words, dips below the line, swings out into the margin right of the column,
   climbs, and curls back in under the contacts, ending in an open
   arrowhead that points up at them. "say hi!" sits in the margin beside
   the arrow's end. On a narrow screen the swing stays inside the
   viewport and the words move under the end. Viewport pixels. */
export function sayHiPath(words: Box, contacts: Box, viewport = Number.POSITIVE_INFINITY) {
  const sx = words.right - Math.min(24, words.width * 0.3);
  const sy = words.bottom + 3;
  const ex = contacts.right - contacts.width * 0.2;
  const ey = contacts.bottom + 6;
  const roomy = viewport - Math.max(words.right, contacts.right) > 110;
  const gutter = Math.min(Math.max(words.right, contacts.right) + 56, viewport - 16);
  const c1x = Math.min(gutter + 8, viewport - 16);
  const c1y = sy + 64;
  const c2x = Math.min(gutter + 14, viewport - 16);
  const c2y = ey + Math.max(40, (sy - ey) * 0.3);
  const line = `M ${r(sx)} ${r(sy)} C ${r(c1x)} ${r(c1y)}, ${r(c2x)} ${r(c2y)}, ${r(ex)} ${r(ey)}`;
  /* The head points along the curve's last tangent, from c2 to the end. */
  const angle = Math.atan2(ey - c2y, ex - c2x);
  const wing = (turn: number) => {
    const a = angle + Math.PI + turn;
    return `${r(ex + Math.cos(a) * 9)} ${r(ey + Math.sin(a) * 9)}`;
  };
  const head = `M ${wing(-0.5)} L ${r(ex)} ${r(ey)} L ${wing(0.5)}`;
  const text = roomy
    ? { x: r(contacts.right + 14), y: r(contacts.bottom + 30), anchor: "start" as const }
    : { x: r(ex - 12), y: r(ey + 28), anchor: "end" as const };
  return { line, head, text };
}

const r = (value: number) => Math.round(value * 10) / 10;

/* Each letter of "skiing" drops this far below the one before it
   (global.css), so the word becomes a slope. */
export const SKI_STEP_PX = 2;

/* The slope's angle in degrees for a word `width` px wide of `letters`
   letters: each letter is about width / letters wide and sits
   SKI_STEP_PX below the last, so the skier tilts to match the letters
   it rides instead of a guessed angle. */
export function skiSlope(width: number, letters: number): number {
  if (width <= 0 || letters <= 0) return 0;
  return (Math.atan2(SKI_STEP_PX, width / letters) * 180) / Math.PI;
}
