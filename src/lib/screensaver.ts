/* The old-TV screensaver (shell/screensaver.tsx): after a while with no
   input, or on coming back to a tab left for a while, the page dims and a
   card drifts around the screen. Each time it touches an edge it turns a
   new colour and shows the next thing I made, until it someday lands
   exactly in a corner. The rules live here as plain functions. */

/* Half a minute without a key, a click, a scroll or a pointer moving, so
   most people get to see it. On a page made for reading (a post or a case
   study), where a still minute is just someone reading, two minutes. */
export const IDLE_MS = 30_000;
export const READING_IDLE_MS = 120_000;

export function idleFor(path: string): number {
  return /^\/(writing|work)\/[^/]+\/?$/.test(path) ? READING_IDLE_MS : IDLE_MS;
}

/* Z (for sleep) puts the screen to sleep at once: a plain z, with no
   modifier, typed outside a field. */
export function isSleepKey(key: string, modifiers: boolean, inField: boolean): boolean {
  return !modifiers && !inField && (key === "z" || key === "Z");
}
/* Speed in CSS pixels per second, on each axis. */
export const DRIFT = 72;
/* Touching two edges within this many pixels of each other counts as a corner. */
export const CORNER_SLACK = 2;

export type Box = { width: number; height: number };
export type Drifter = { x: number; y: number; vx: number; vy: number };
export type DriftStep = { drifter: Drifter; hitX: boolean; hitY: boolean; corner: boolean };

/* Whether the page has been left long enough. A clock that reads before
   the last input (a changed system time) is not idle. */
export function isIdle(lastInput: number, now: number, after = IDLE_MS): boolean {
  return now - lastInput >= after;
}

/* Moves the name `dt` seconds on and bounces it off the edges of `area`.
   An axis that hits flips its direction; both at once (within the slack)
   is a corner. */
export function drift(d: Drifter, size: Box, area: Box, dt: number): DriftStep {
  const maxX = Math.max(0, area.width - size.width);
  const maxY = Math.max(0, area.height - size.height);
  let { x, y, vx, vy } = d;
  x += vx * dt;
  y += vy * dt;
  let hitX = false;
  let hitY = false;
  if (x <= 0) {
    x = -x;
    vx = Math.abs(vx);
    hitX = true;
  } else if (x >= maxX) {
    x = 2 * maxX - x;
    vx = -Math.abs(vx);
    hitX = true;
  }
  if (y <= 0) {
    y = -y;
    vy = Math.abs(vy);
    hitY = true;
  } else if (y >= maxY) {
    y = 2 * maxY - y;
    vy = -Math.abs(vy);
    hitY = true;
  }
  x = Math.min(Math.max(x, 0), maxX);
  y = Math.min(Math.max(y, 0), maxY);
  const nearX = x <= CORNER_SLACK || x >= maxX - CORNER_SLACK;
  const nearY = y <= CORNER_SLACK || y >= maxY - CORNER_SLACK;
  const corner = (hitX && hitY) || (hitX && nearY) || (hitY && nearX);
  return { drifter: { x, y, vx, vy }, hitX, hitY, corner };
}

/* Where it starts: somewhere inside, heading off at 45°, picked by `random`. */
export function launch(size: Box, area: Box, random: () => number = Math.random): Drifter {
  const maxX = Math.max(0, area.width - size.width);
  const maxY = Math.max(0, area.height - size.height);
  return {
    x: maxX * (0.15 + random() * 0.7),
    y: maxY * (0.15 + random() * 0.7),
    vx: random() < 0.5 ? -DRIFT : DRIFT,
    vy: random() < 0.5 ? -DRIFT : DRIFT,
  };
}

/* The tints the logo cycles through, one step per edge, as a DVD
   player's logo does: phosphor colours, multiplied into the picture. */
export const TINTS = [
  [0.42, 0.62, 1],
  [1, 0.42, 0.78],
  [0.45, 1, 0.62],
  [1, 0.78, 0.36],
  [0.72, 0.52, 1],
  [1, 1, 1],
] as const;
export function nextTint(index: number): number {
  return (index + 1) % TINTS.length;
}

/* Coming back to a tab that sat in the background this long shows the
   screensaver at once, as if the screen fell asleep while you were away. */
export const RETURN_MS = 20_000;
export function showsOnReturn(hiddenFor: number, after = RETURN_MS): boolean {
  return hiddenFor >= after;
}

/* Only a press wakes it: a click, a tap, or any normal key (Tab, Enter,
   Space, a letter, Esc), so a keyboard is never stuck behind it. A modifier
   held alone does not count. The pointer can move over it freely, to watch
   and to play with the card. */
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Fn", "FnLock", "OS", "Hyper", "Super"]);
export function wakes(type: string, key?: string): boolean {
  if (type === "pointerdown" || type === "touchstart") return true;
  return type === "keydown" && key !== undefined && key !== "Unidentified" && !MODIFIER_KEYS.has(key);
}

/* The key that woke it is spent on waking: its release does not reach the
   page either (Space on a focused button clicks on keyup). */
export function swallowsKeyUp(wakeKey: string | null, type: string, key?: string): boolean {
  return wakeKey !== null && type === "keyup" && key === wakeKey;
}

/* While it shows, the page under it does not scroll: no wheel, no swipe,
   no scrolling key. */
const SCROLL_KEYS = new Set([" ", "Spacebar", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End"]);
export function blocksScroll(type: string, key?: string): boolean {
  if (type === "wheel" || type === "touchmove") return true;
  return type === "keydown" && key !== undefined && SCROLL_KEYS.has(key);
}

/* The press that wakes it is spent on waking: its click does not reach
   the link under the dimmed page. */
export const WAKE_GRACE_MS = 600;
export function swallowsClick(sinceWake: number): boolean {
  return sinceWake >= 0 && sinceWake < WAKE_GRACE_MS;
}

/* The TV's own resolution, across: the picture is drawn this many pixels
   wide and the set scales it up, so its pixels show. */
export const TV_WIDTH = 640;
/* The logo's width on that screen, in its pixels. */
export const LOGO_WIDTH = 188;

/* Switching the set on and off, as a CRT does: on, a bright line opens
   from the middle into the picture; off, the picture folds into that line
   and the line into a dot. `t` is seconds since the switch. Returns how
   open the picture is across (x) and down (y), and how much brighter the
   line burns while it is thin. */
export const POWER_ON_S = 0.42;
export const POWER_OFF_S = 0.36;
export function power(on: boolean, t: number): { x: number; y: number; glow: number } {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const ease = (v: number) => 1 - (1 - v) ** 3;
  if (on) {
    const x = ease(clamp(t / (POWER_ON_S * 0.35)));
    const y = ease(clamp((t - POWER_ON_S * 0.3) / (POWER_ON_S * 0.7)));
    return { x, y: Math.max(y, 0.004), glow: 1 + 3 * (1 - y) };
  }
  const y = 1 - ease(clamp(t / (POWER_OFF_S * 0.55)));
  const x = 1 - ease(clamp((t - POWER_OFF_S * 0.5) / (POWER_OFF_S * 0.5)));
  return { x: Math.max(x, 0), y: Math.max(y, 0.004), glow: 1 + 3 * (1 - y) };
}
