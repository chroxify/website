/* The rules a fingertip is read by, kept pure so they can be tested apart
   from the events that feed them. Components hold the timers and the
   listeners; these decide what a touch means.

   A touch is a tap until it travels further than TAP_SLOP: then it is the
   page scrolling, and nothing it started (a press state, a hold) goes on.
   A touch that stays put for LONG_PRESS_MS is a hold. */

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Edges = { left: number; right: number };

/* How far a finger may wander and still be tapping, in CSS pixels: a
   little under the browsers' own scroll slop, so a press lets go before
   the page starts to move under it. */
export const TAP_SLOP = 10;
/* A press shows only once the finger has rested this long, so a flick
   that turns out to be a scroll never flashes a row. */
export const PRESS_DELAY_MS = 70;
/* Once shown, a press stays at least this long, so even the quickest tap
   is seen to land. */
export const PRESS_MIN_MS = 120;
/* A finger held this long without moving is a hold: a row's still peeks. */
export const LONG_PRESS_MS = 420;

/* The phone or tablet media query, the same one the `touch` variant uses. */
export const TOUCH_QUERY = "(hover: none) and (pointer: coarse)";

/* Whether this is a phone or tablet right now. */
export function isTouch(): boolean {
  return typeof matchMedia === "function" && matchMedia(TOUCH_QUERY).matches;
}

export function travel(from: Point, to: Point): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

/* Whether a touch that started at `from` and is now at `to` has become a
   scroll (or a drag), and so is no longer a tap or a hold. */
export function isScroll(from: Point, to: Point, slop = TAP_SLOP): boolean {
  return travel(from, to) > slop;
}

/* How much longer a press stays drawn after the finger lifts. `shownAt`
   is when it was drawn, or null when the lift came before the press
   delay: then it is drawn at the lift and stays the whole minimum. */
export function releaseDelay(shownAt: number | null, now: number, min = PRESS_MIN_MS): number {
  if (shownAt === null) return min;
  return Math.max(0, min - (now - shownAt));
}

/* Where a peeking still sits: centred over the finger, a little above it
   so the finger never covers it, and kept `margin` inside the viewport.
   With no room above (the finger near the top), it drops below instead. */
export function peekPlacement(
  finger: Point,
  card: Size,
  viewport: Size,
  { margin = 16, gap = 28, top = 0 }: { margin?: number; gap?: number; top?: number } = {},
): Point & { below: boolean } {
  const maxX = Math.max(margin, viewport.width - margin - card.width);
  const x = Math.min(maxX, Math.max(margin, finger.x - card.width / 2));
  const above = finger.y - gap - card.height;
  const below = above < top + margin;
  const y = below
    ? Math.min(finger.y + gap, viewport.height - margin - card.height)
    : above;
  return { x, y, below };
}

/* How far to slide a card that opens under a link so it stays inside the
   column: `left` is where it would open, `width` its width. It slides
   right when it starts before the column, left when it runs past it, and
   never further left than the column's own edge. */
export function columnShift(left: number, width: number, column: Edges): number {
  if (left < column.left) return column.left - left;
  const over = left + width - column.right;
  if (over <= 0) return 0;
  return -Math.min(over, left - column.left);
}

/* What a tap on a link that opens a card does: the first tap opens the
   card instead of following the link; a tap while it is open follows it. */
export function tapOnCardLink(open: boolean): "open" | "follow" {
  return open ? "follow" : "open";
}

/* Two taps this close in time and place are a double tap (a map zooms in). */
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_SLOP = 24;
export type Tap = Point & { at: number };

/* Whether `next` is the second tap of a double tap after `last`. */
export function isDoubleTap(last: Tap | null, next: Tap): boolean {
  if (!last) return false;
  return next.at - last.at <= DOUBLE_TAP_MS && travel(last, next) <= DOUBLE_TAP_SLOP;
}

/* A swipe: a quick flick that travels at least SWIPE_MIN, at least twice
   as far along one axis as across it, within SWIPE_MS. Named by the way
   the finger went, so "up" is a finger moving up the glass. */
export type Swipe = "up" | "down" | "left" | "right";
export const SWIPE_MIN = 40;
export const SWIPE_MS = 600;

export function swipeDirection(from: Point, to: Point, ms: number, { min = SWIPE_MIN, within = SWIPE_MS } = {}): Swipe | null {
  if (ms > within) return null;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < min) return null;
  if (ax >= 2 * ay) return dx > 0 ? "right" : "left";
  if (ay >= 2 * ax) return dy > 0 ? "down" : "up";
  return null;
}

/* A tap, as opposed to a swipe, a scroll or a hold: short and on the spot. */
export const TAP_MS = 350;
export function isTap(from: Point, to: Point, ms: number): boolean {
  return ms <= TAP_MS && !isScroll(from, to);
}
