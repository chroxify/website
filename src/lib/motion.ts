import type { Transition } from "motion/react";

/* The motion tokens for JavaScript: Motion components and element.animate.
   CSS reads the same curves and durations from src/styles/tokens.css, and
   motion.test.ts fails when the two drift apart. */

export type Bezier = readonly [number, number, number, number];

/* --ease-*: the five curves, as Motion's cubic-bezier tuples. */
export const EASE = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.77, 0, 0.175, 1],
  drawer: [0.32, 0.72, 0, 1],
  emphasized: [0.22, 1, 0.36, 1],
  surface: [0.25, 0.1, 0.25, 1],
} as const satisfies Record<string, Bezier>;

export type EaseName = keyof typeof EASE;

/* --duration-*: in seconds, as Motion counts. */
export const DURATION = {
  state: 0.12,
  popup: 0.15,
  move: 0.2,
  sheet: 0.25,
} as const;

export type DurationName = keyof typeof DURATION;

/* Tweens by role: the curve and the duration that belong together. */
export const TWEEN = {
  /* Hover, press, focus. */
  state: { duration: DURATION.state, ease: EASE.out },
  /* Popovers and tooltips appearing. */
  popup: { duration: DURATION.popup, ease: EASE.out },
  /* An indicator or a height moving to its new place. */
  move: { duration: DURATION.move, ease: EASE.emphasized },
  /* A sheet sliding in. */
  sheet: { duration: DURATION.sheet, ease: EASE.drawer },
} as const satisfies Record<string, Transition>;

/* Springs for anything a hand moves or that follows the pointer. Each is
   set by how long it looks (visualDuration) and how far it overshoots
   (bounce), so they stay comparable with the tweens above. */
export const SPRING = {
  /* Settles without overshoot: layout, toggles, indicators. */
  smooth: { type: "spring", visualDuration: 0.3, bounce: 0 },
  /* Quick with a trace of give: presses that spring back, small pops. */
  snappy: { type: "spring", visualDuration: 0.2, bounce: 0.15 },
  /* Visibly elastic, for playful moments only. */
  bouncy: { type: "spring", visualDuration: 0.45, bounce: 0.35 },
} as const satisfies Record<string, Transition>;

export type SpringName = keyof typeof SPRING;

/* Enter presets: what a thing looks like before it arrives. Short moves:
   8px, a 4px blur and a 5% scale read as arrival, not travel. */
export const ENTER = {
  fade: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: DURATION.sheet, ease: EASE.out },
  },
  rise: {
    initial: { opacity: 0, y: 8, filter: "blur(4px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: DURATION.sheet, ease: EASE.out },
  },
  pop: {
    initial: { opacity: 0, scale: 0.95, filter: "blur(2px)" },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
    transition: { duration: DURATION.sheet, ease: EASE.emphasized },
  },
} as const;

/* A transition played `factor` times slower: tweens by duration, springs
   by visualDuration, and any delay with them. For slow-motion demos. */
export function slowed(transition: Transition, factor: number): Transition {
  const out: Record<string, unknown> = { ...transition };
  for (const key of ["duration", "visualDuration", "delay"] as const) {
    const value = out[key];
    if (typeof value === "number") out[key] = value * factor;
  }
  return out as Transition;
}

/* A list that arrives item by item: pass the index, get the delay. Capped
   so a long list never takes longer than its first few items. */
export function stagger(index: number, step = 0.03, max = 8): number {
  return Math.min(Math.max(index, 0), max) * step;
}

/* A curve as CSS writes it, for element.animate and inline styles. */
export function cssEase(name: EaseName): string {
  return `cubic-bezier(${EASE[name].join(", ")})`;
}

/* The curve's y at x, for plotting it. Solves x(t) by Newton steps with a
   bisection fallback, as browsers do. */
export function sampleBezier([x1, y1, x2, y2]: Bezier, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
  const slope = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * (1 - t) * t + 3 * (1 - b) * t ** 2;

  let t = x;
  for (let i = 0; i < 8; i++) {
    const error = at(x1, x2, t) - x;
    if (Math.abs(error) < 1e-6) return at(y1, y2, t);
    const d = slope(x1, x2, t);
    if (Math.abs(d) < 1e-6) break;
    t -= error / d;
  }
  let lo = 0;
  let hi = 1;
  t = x;
  for (let i = 0; i < 40; i++) {
    const value = at(x1, x2, t);
    if (Math.abs(value - x) < 1e-6) break;
    if (value < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return at(y1, y2, t);
}
