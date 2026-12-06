/* The parts of the Shader primitive that need no GPU: when it runs, how
   big it draws, how its clock counts and how the pointer follows. Kept
   apart from shader.tsx so tests can drive them. */

/* What the canvas is doing.
   fallback: no WebGL2, the shader failed to build, or the caller turned it
     off; the CSS background shows instead.
   static: the user prefers reduced motion; one frame is drawn and held.
   paused: offscreen, in a hidden tab, or the caller stopped it
     (`playing` off); the last frame stays, no work.
   running: drawing every animation frame. */
export type ShaderMode = "fallback" | "static" | "paused" | "running";

export function shaderMode(state: {
  supported: boolean;
  reducedMotion: boolean;
  onscreen: boolean;
  pageVisible: boolean;
  /* The caller's own switch; on unless given. */
  playing?: boolean;
}): ShaderMode {
  if (!state.supported) return "fallback";
  if (state.reducedMotion) return "static";
  if (!state.onscreen || !state.pageVisible || state.playing === false) return "paused";
  return "running";
}

/* The device pixel ratio, capped: a full-bleed shader at 3× costs nine
   times the fragments of 1× for detail the grain hides anyway. */
export function cappedPixelRatio(devicePixelRatio: number, max: number): number {
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.max(1, Math.min(ratio, max));
}

/* The drawing buffer for a box of CSS pixels: whole pixels, at least one
   each way, so a collapsed box never asks for a zero-sized buffer. */
export function bufferSize(cssWidth: number, cssHeight: number, ratio: number): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round(cssWidth * ratio)),
    height: Math.max(1, Math.round(cssHeight * ratio)),
  };
}

/* Shader time in seconds that only moves while the shader runs, so a
   pause offscreen resumes where it left off instead of jumping ahead. */
export class ShaderClock {
  private base: number;
  private since: number | null = null;

  constructor(startSeconds = 0) {
    this.base = startSeconds;
  }

  get running(): boolean {
    return this.since !== null;
  }

  resume(nowMs: number): void {
    if (this.since === null) this.since = nowMs;
  }

  pause(nowMs: number): void {
    if (this.since === null) return;
    this.base += (nowMs - this.since) / 1000;
    this.since = null;
  }

  time(nowMs: number): number {
    return this.since === null ? this.base : this.base + (nowMs - this.since) / 1000;
  }
}

/* One step of the pointer easing toward its target, frame-rate
   independent: `rate` is how much of the gap closes per second, as an
   exponential decay. */
export function follow(current: number, target: number, dtSeconds: number, rate = 4): number {
  const dt = Math.min(Math.max(dtSeconds, 0), 0.1);
  return target + (current - target) * Math.exp(-rate * dt);
}

/* Whether a fragment is GLSL ES 3.00, which only WebGL2 compiles. The
   #version line must come first, after nothing but whitespace. */
export function isGlsl300(source: string): boolean {
  return /^\s*#version\s+300\s+es\b/.test(source);
}

/* Film grain for the CSS still: SVG turbulence as a mid-grey whose alpha is
   the noise, so it darkens light and lightens dark the way the shader's
   grain does. Tiled at 160px; one small data URL, no request. */
export const GRAIN_LAYER =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 .2 0 0 0 -.08'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")";

/* Where the still puts each colour after the base: soft overlapping
   ellipses that read like one frame of the folding field, the last
   colour (the glow) low on the right, as the shader draws it. */
const BLOBS: readonly [string, string, string, string] = [
  "80% 70% at 15% 10%",
  "70% 95% at 55% 35%",
  "95% 110% at 85% 90%",
  "50% 60% at 30% 85%",
];

/* The CSS background behind the canvas: shown before the first frame and
   instead of it in fallback, so it is a still built from the shader's own
   colours, with the same grain. `grain: false` leaves the grain out: the
   grain is an image, and a large image that paints late counts as the
   page's largest paint (LCP), where gradients never do. */
export function fallbackBackground(colors: readonly string[], { grain = true }: { grain?: boolean } = {}): string {
  const [base, ...rest] = colors;
  if (base === undefined) return "var(--bg-2)";
  const grainLayers = grain ? [GRAIN_LAYER] : [];
  if (rest.length === 0) return [...grainLayers, `var(${base})`].join(", ");
  const glow = rest.length > 1 ? rest[rest.length - 1] : undefined;
  const folds = glow ? rest.slice(0, -1) : rest;
  const blob = (at: string, name: string, strength: number) =>
    `radial-gradient(${at}, color-mix(in oklab, var(${name}) ${strength}%, transparent), transparent 72%)`;
  const layers = [
    ...(glow ? [blob(BLOBS[2], glow, 100)] : []),
    ...folds.map((name, index) => blob(index === 0 ? BLOBS[0] : BLOBS[3], name, 100)),
    /* The first fold also bands through the middle, so the base never
       shows as a flat field. */
    blob(BLOBS[1], folds[0] ?? base, 70),
  ];
  return [...grainLayers, ...layers, `var(${base})`].join(", ");
}

/* Reads a canvas 2D pixel that a colour was painted into: 0–255 sRGB to
   0–1, which is what a vec3 uniform takes. */
export function toUnitRgb(data: ArrayLike<number>): [number, number, number] {
  return [(data[0] ?? 0) / 255, (data[1] ?? 0) / 255, (data[2] ?? 0) / 255];
}

export type UniformValue = number | readonly number[];

/* The WebGL call a uniform value needs, by its length. */
export function uniformKind(value: UniformValue): "1f" | "2f" | "3f" | "4f" {
  if (typeof value === "number") return "1f";
  switch (value.length) {
    case 1:
      return "1f";
    case 2:
      return "2f";
    case 3:
      return "3f";
    case 4:
      return "4f";
    default:
      throw new Error(`A uniform takes 1 to 4 numbers, got ${value.length}`);
  }
}

/* Which texture unit each sampler takes: one each, in the order given,
   skipping a sampler with no image yet. WebGL1 guarantees 8 units in a
   fragment shader, so more than that is a mistake to catch early. */
export function textureUnits(textures: Readonly<Record<string, string | null | undefined>>): Array<[string, string]> {
  const named = Object.entries(textures).filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (named.length > 8) throw new Error(`A shader takes at most 8 textures, got ${named.length}`);
  return named;
}

/* A dissolve between two stills: the one it comes from, the one it goes
   to, and when it started (ms). Opening on a still shows it at once. */
export type Dissolve = { from: string | null; to: string | null; start: number };

export const DISSOLVE_IDLE: Dissolve = { from: null, to: null, start: Number.NEGATIVE_INFINITY };

/* How far a dissolve has come, 0 to 1, eased out: quick to start, soft to
   land, like the card's own movement. */
export function dissolveProgress(start: number, now: number, durationMs: number): number {
  if (durationMs <= 0) return 1;
  const t = Math.min(Math.max((now - start) / durationMs, 0), 1);
  return 1 - (1 - t) ** 3;
}

/* The dissolve after the pointer moves to `key` (null: off every still).
   From nothing it shows `key` at once. Moving on mid-dissolve starts from
   whichever still was more visible, so a quick sweep across rows never
   jumps back to one that had all but gone. */
export function dissolveTo(state: Dissolve, key: string | null, now: number, durationMs: number): Dissolve {
  if (key === null) return DISSOLVE_IDLE;
  if (key === state.to) return state;
  /* From nothing, or with no time to dissolve (reduced motion), the still
     lands at once: a start of -Infinity reads as fully arrived at any
     duration the caller measures progress with. */
  if (state.to === null || durationMs <= 0) return { from: key, to: key, start: Number.NEGATIVE_INFINITY };
  const from = dissolveProgress(state.start, now, durationMs) < 0.5 ? state.from : state.to;
  return { from, to: key, start: now };
}
