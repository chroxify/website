/* The decisions inside the seven craft demos, kept apart from Motion and
   React so logic.test.ts can check them. */

/* Carousel: where one tile sits, from the stage's middle, on each axis.
   Every tile is placed on its own, so turning the strip from across to
   down moves each tile along a straight path instead of jumping when
   the row reflows into a column. */
export function carouselTile(
  index: number,
  focused: number,
  step: number,
  across: boolean,
): { x: number; y: number } {
  const along = (index - focused) * step;
  return across ? { x: along, y: 0 } : { x: 0, y: along };
}

/* Filters: how one pill meets its neighbours. Active neighbours melt
   into one run: a pill joins the one before when both are on, and the one
   after likewise. The first pill of a run (on, joined only forward) is
   marked so it can keep a deeper fill and see where the run grew from. */
export type FilterJoin = { before: boolean; after: boolean; first: boolean };

export function filterJoin(active: readonly boolean[], index: number): FilterJoin {
  const on = active[index] === true;
  const before = on && active[index - 1] === true;
  const after = on && active[index + 1] === true;
  return { before, after, first: after && !before };
}

/* Quick Reaction: a second tap inside the window is a double tap. */
export const DOUBLE_TAP_MS = 300;

export function isDoubleTap(now: number, last: number, window = DOUBLE_TAP_MS): boolean {
  return last > 0 && now - last < window;
}

export type Burst = { x: number; y: number; drift: number; lift: number; tilt: number };

/* Quick Reaction: the emoji one double tap throws up, fanned out sideways
   around the tap, each lifted a little differently. `random` returns
   [0, 1), so a test can pin it. */
export function burst(x: number, y: number, count: number, random: () => number = Math.random): Burst[] {
  const middle = (count - 1) / 2;
  return Array.from({ length: count }, (_, index) => ({
    x,
    y,
    drift: (index - middle) * 36,
    lift: random() * 20 - 10,
    tilt: random() * 60 - 30,
  }));
}

/* Order: the three checks an order runs, one after another. */
export const ORDER_STEPS = [
  { label: "Stock", working: "Checking", done: "Available" },
  { label: "Payment", working: "Processing", done: "Received" },
  { label: "Delivery", working: "Preparing", done: "Shipped" },
] as const;

/* How long one step takes from its first line to its tick, in ms. */
export const ORDER_STEP_MS = 1600;
/* How long a step shows its working label before it turns done. */
export const ORDER_WORK_MS = 1100;

export type OrderLine = { label: string; status: string; done: boolean };

/* Order: the lines the open button shows `elapsed` ms after the click,
   and whether every step is through. A step appears when the one before
   it is done, reads its working label, then its done label. */
export function orderProgress(elapsed: number): { lines: OrderLine[]; finished: boolean } {
  const lines: OrderLine[] = [];
  ORDER_STEPS.forEach((step, index) => {
    const start = index * ORDER_STEP_MS;
    if (elapsed < start) return;
    const done = elapsed - start >= ORDER_WORK_MS;
    lines.push({ label: step.label, status: done ? step.done : step.working, done });
  });
  const finished = elapsed >= (ORDER_STEPS.length - 1) * ORDER_STEP_MS + ORDER_WORK_MS + 400;
  return { lines, finished };
}
