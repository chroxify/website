/* My photo on the home page waves when you click it (and when you type
   "hello"). Click it too often and it starts to age like an old print:
   the colour fades to sepia, stains creep in, a crease shows and the
   corners wear away. These are the pure parts: how worn the photo is
   after so many clicks, and the outline of its worn edge. */

/* Clicks that only wave; every click after them wears the photo a step. */
export const WAVES_BEFORE_WEAR = 3;
export const WEAR_STEPS = 6;

/* How worn the photo is after this many clicks, from 0 (new) to 1. */
export function wearAfter(clicks: number): number {
  const steps = Math.max(0, Math.floor(clicks) - WAVES_BEFORE_WEAR);
  return Math.min(steps / WEAR_STEPS, 1);
}

/* A small seeded random, so the same wear always tears the same way. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Point = readonly [number, number];

/* The photo's outline in a 100 × 100 box: a rounded square (radius 28,
   as the photo is drawn), walked as `count` points. Worn, the corners are
   nibbled inward in a ragged line, deepest at each corner's middle and
   deeper the more worn it is; new, every point lies on the outline. */
export function wornOutline(wear: number, { count = 160, radius = 28, depth = 11, seed = 7 } = {}): Point[] {
  const w = Math.min(Math.max(wear, 0), 1);
  const next = random(seed);
  const side = 100 - 2 * radius;
  const arc = (Math.PI / 2) * radius;
  const perimeter = 4 * side + 4 * arc;
  /* Each corner's own share of the wear: one goes first, one lasts. */
  const corner = [0, 1, 2, 3].map(() => 0.6 + next() * 0.8);
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const d = (i / count) * perimeter;
    const leg = side + arc;
    const k = Math.floor(d / leg) % 4;
    const t = d - k * leg;
    // Each leg: a straight side, then the corner's arc, clockwise from the top left.
    let x: number;
    let y: number;
    let nx: number;
    let ny: number;
    let closeness: number;
    const centres: Point[] = [
      [100 - radius, radius],
      [100 - radius, 100 - radius],
      [radius, 100 - radius],
      [radius, radius],
    ];
    if (t < side) {
      const s = radius + t;
      [x, y, nx, ny] = [
        [s, 0, 0, 1],
        [100, s, -1, 0],
        [100 - s, 100, 0, -1],
        [0, 100 - s, 1, 0],
      ][k] as [number, number, number, number];
      // Near the ends of a side the wear runs in from the corner.
      const fromEnd = Math.min(t, side - t);
      closeness = Math.max(0, 1 - fromEnd / 14) * 0.5;
    } else {
      const a = (t - side) / radius - Math.PI / 2 + (k * Math.PI) / 2;
      const [cx, cy] = centres[k] as Point;
      x = cx + Math.cos(a) * radius;
      y = cy + Math.sin(a) * radius;
      nx = -Math.cos(a);
      ny = -Math.sin(a);
      const mid = Math.abs((t - side) / arc - 0.5) * 2;
      closeness = 1 - mid * 0.5;
    }
    // The side that follows a corner wears with that corner; the one before it with the last.
    const which = t < side / 2 ? (k + 3) % 4 : k;
    const ragged = 0.35 + next() * 0.65;
    const inward = w * w * depth * closeness * ragged * (corner[which] as number);
    points.push([round(x + nx * inward), round(y + ny * inward)]);
  }
  return points;
}

/* The outline as a mask image for CSS: the photo shows where it is white. */
export function wornMask(wear: number): string {
  const d = `M${wornOutline(wear)
    .map(([x, y]) => `${x} ${y}`)
    .join("L")}Z`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='${d}' fill='white'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const round = (value: number) => Math.round(value * 100) / 100;

/* Waves my photo (and the header's, on other pages): `data-hello` on the
   root runs the wave in global.css. A click once the photo has rocked
   back (WAVE_REPEAT_MS) starts a fresh wave at once; one sooner lets the
   wave under way play out, so quick clicks never make it jitter. */
export const WAVE_MS = 1600;
export const WAVE_REPEAT_MS = 800;
let waving = 0;
let wavedAt = Number.NEGATIVE_INFINITY;
export function wave(root: HTMLElement = document.documentElement) {
  const now = performance.now();
  if (!canWaveAgain(wavedAt, now)) return;
  window.clearTimeout(waving);
  if ("hello" in root.dataset) {
    delete root.dataset.hello;
    void root.offsetWidth; // restart the animation
  }
  root.dataset.hello = "";
  wavedAt = now;
  waving = window.setTimeout(() => {
    delete root.dataset.hello;
    waving = 0;
  }, WAVE_MS);
}

/* Whether a new wave may start, `now` ms after the last one began. */
export function canWaveAgain(lastAt: number, now: number): boolean {
  return now - lastAt >= WAVE_REPEAT_MS;
}

/* How many times my photo has been clicked this visit. It lives here, not
   in a component, so the wear follows you to every page: the header's
   photo wears the same as the home page's, and only a reload brings a new
   print. */
let clicks = 0;
const listeners = new Set<() => void>();
export function photoClicks(): number {
  return clicks;
}
export function clickPhoto(): number {
  clicks += 1;
  for (const listener of listeners) listener();
  return clicks;
}
export function subscribePhoto(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
