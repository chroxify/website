import { found } from "@/lib/eggs";

/* How many hats a knock drops, and how long the longest fall takes. */
const HATS = 42;
const FALL_MS = 2800;

/* A post that is not out yet: "Soon" in a small caution-taped pill. Point
   at it and the tape marches; knock on it (click) and hard hats rain down
   from the top of the window (the "Hard hat" egg). */
export function SoonBadge() {
  return (
    <button
      type="button"
      className="soon-badge hit-area"
      aria-label="Coming soon"
      onClick={() => {
        found("soon");
        dropHats();
      }}
    >
      Soon
    </button>
  );
}

/* A hard hat, three-quarter view: a shaded dome with a raised ridge down
   its crown, a highlight, a short peak at the front and a brim whose
   underside sits in shadow, with a soft contact shadow drawn in rather
   than a CSS filter. Built once as an image every hat shares, so the
   browser decodes and rasterises it a single time. */
const HAT_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 52" width="96" height="78">` +
  `<defs>` +
  `<radialGradient id="a" cx="38%" cy="28%" r="78%">` +
  `<stop offset="0" stop-color="#ffe680"/><stop offset=".45" stop-color="#fbc52a"/><stop offset="1" stop-color="#d99a00"/>` +
  `</radialGradient>` +
  `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="#f4b400"/><stop offset="1" stop-color="#b57f00"/>` +
  `</linearGradient>` +
  `<linearGradient id="c" x1="0" y1="0" x2="1" y2="0">` +
  `<stop offset="0" stop-color="#ffd84a"/><stop offset=".5" stop-color="#ffeb99"/><stop offset="1" stop-color="#e9ab00"/>` +
  `</linearGradient>` +
  `<radialGradient id="s"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>` +
  `</defs>` +
  `<ellipse cx="32" cy="44" rx="31" ry="7" fill="url(#s)"/>` +
  `<ellipse cx="32" cy="38" rx="30" ry="7.5" fill="url(#b)"/>` +
  `<ellipse cx="32" cy="36.6" rx="28.5" ry="6" fill="#f2b300"/>` +
  `<path d="M9 36c0-15 10.3-27 23-27s23 12 23 27c-6 2.6-14.6 4-23 4S15 38.6 9 36z" fill="url(#a)"/>` +
  `<path d="M28.6 9.3c1.1-.2 2.2-.3 3.4-.3s2.3.1 3.4.3c1 9.4 1.2 20 .8 30.4-1.4.2-2.8.3-4.2.3s-2.8-.1-4.2-.3c-.4-10.4-.2-21 .8-30.4z" fill="url(#c)"/>` +
  `<path d="M15 22c2.6-6 7.2-10 12.6-11.6" stroke="#fff7cc" stroke-opacity=".85" stroke-width="2.4" stroke-linecap="round" fill="none"/>` +
  `<path d="M9 36c6 2.6 14.6 4 23 4s17-1.4 23-4" stroke="#b37a00" stroke-opacity=".55" stroke-width="1.2" fill="none"/>` +
  `</svg>`;

/* Every hat lives on one full-window canvas, drawn each frame from a
   single bitmap of the hat rasterised once at the screen's density. A
   knock only appends plain numbers to a list; nothing touches the DOM per
   hat, so a thousand hats in the air cost a thousand drawImage calls (well
   under a millisecond) and every hat ever dropped falls all the way. The
   loop runs only while something is falling, and the canvas goes with the
   last hat. Under reduced motion nothing falls; the egg still counts. */
type Hat = {
  x: number;
  start: number;
  duration: number;
  size: number;
  flip: number;
  tilt: number;
  spin: number;
  drift: number;
};

const HAT_W = 64;
const HAT_H = 52;
const hats: Hat[] = [];
let canvas: HTMLCanvasElement | null = null;
let context: CanvasRenderingContext2D | null = null;
let sprite: HTMLCanvasElement | null = null;
let frame = 0;
let width = 0;
let height = 0;
let ratio = 1;

/* The hat at 1.5× its largest drawn size, so scaled-down hats stay crisp. */
function makeSprite(onReady: () => void) {
  const image = new Image();
  image.decoding = "async";
  image.src = `data:image/svg+xml,${encodeURIComponent(HAT_SVG)}`;
  image.decode().then(
    () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2) * 1.5;
      const surface = document.createElement("canvas");
      surface.width = Math.ceil(HAT_W * scale);
      surface.height = Math.ceil(HAT_H * scale);
      surface.getContext("2d")?.drawImage(image, 0, 0, surface.width, surface.height);
      sprite = surface;
      onReady();
    },
    () => {},
  );
}

function resize() {
  if (!canvas || !context) return;
  ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.imageSmoothingQuality = "medium";
}

function mount() {
  if (canvas?.isConnected) return;
  canvas = document.createElement("canvas");
  canvas.className = "hat-rain";
  canvas.setAttribute("aria-hidden", "true");
  context = canvas.getContext("2d");
  document.body.append(canvas);
  resize();
  window.addEventListener("resize", resize);
}

function unmount() {
  window.removeEventListener("resize", resize);
  canvas?.remove();
  canvas = null;
  context = null;
}

/* A fall with air: the hat speeds up over the first part of its drop,
   then holds a steady speed to the bottom. A free fall kept speeding up
   to the end, so in the lower half a hat jumped 40px a frame and read as
   stutter; this caps it near 12px. `fall` maps time 0..1 to distance
   0..1: velocity ramps linearly to TERMINAL over ACCEL, then stays. */
const ACCEL = 0.4;
const TERMINAL = 1 / (1 - ACCEL / 2);
function fall(t: number) {
  if (t <= ACCEL) return (TERMINAL * t * t) / (2 * ACCEL);
  return TERMINAL * (ACCEL / 2 + t - ACCEL);
}

function draw(now: number) {
  frame = 0;
  const ctx = context;
  if (!ctx || !sprite) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas?.width ?? 0, canvas?.height ?? 0);
  const travel = height + 140;
  let write = 0;
  for (let index = 0; index < hats.length; index++) {
    const hat = hats[index] as Hat;
    const t = (now - hat.start) / hat.duration;
    if (t >= 1) continue;
    hats[write++] = hat;
    if (t < 0) continue;
    const eased = fall(t);
    const x = hat.x * width + hat.drift * eased;
    const y = -HAT_H + travel * eased;
    const angle = hat.tilt + hat.spin * eased;
    const cos = Math.cos(angle) * hat.size * ratio;
    const sin = Math.sin(angle) * hat.size * ratio;
    ctx.setTransform(cos * hat.flip, sin * hat.flip, -sin, cos, x * ratio, y * ratio);
    ctx.drawImage(sprite, -HAT_W / 2, -HAT_H / 2, HAT_W, HAT_H);
  }
  hats.length = write;
  if (hats.length > 0) frame = requestAnimationFrame(draw);
  else unmount();
}

function play() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function dropHats() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  mount();
  /* A different crowd every time: how many, where, how big, which way
     they face, how they tumble and when each lets go. The width is cut
     into slots, one hat each in a shuffled order, so both sides always
     fill while no two knocks look alike. */
  const count = HATS - 8 + Math.floor(Math.random() * 17);
  const order = shuffled(count);
  const now = performance.now();
  for (let index = 0; index < count; index++) {
    const slot = order[index] as number;
    hats.push({
      x: (slot + Math.random()) / count,
      start: now + Math.random() * 800,
      duration: 1700 + Math.random() * (FALL_MS - 1700),
      size: 0.55 + Math.random() * 0.45,
      flip: Math.random() < 0.5 ? -1 : 1,
      tilt: ((Math.random() - 0.5) * 60 * Math.PI) / 180,
      spin: ((Math.random() - 0.5) * 720 * Math.PI) / 180,
      drift: (Math.random() - 0.5) * 160,
    });
  }
  if (sprite) play();
  else makeSprite(play);
}

/* Fisher–Yates: a fresh order for the slots on every knock. */
function shuffled(count: number) {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let index = count - 1; index > 0; index--) {
    const pick = Math.floor(Math.random() * (index + 1));
    [order[index], order[pick]] = [order[pick] as number, order[index] as number];
  }
  return order;
}
