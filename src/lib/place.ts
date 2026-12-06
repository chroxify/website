/* The small sums behind the place card (home/place-card.tsx). */

/* The card opens after a short pause on hover (`.preview` in global.css). */
export const OPEN_DELAY_MS = 180;
/* The globe's opening: it spins twice toward the pin, then leans in. */
export const ZOOM_MS = 2400;
export const SPINS = 2;
/* How close it ends: the globe's radius is CLOSE times its size at rest. */
export const CLOSE = 4;
/* How far a reader may zoom by hand, either way. */
export const MIN_SCALE = 1;
/* Deep enough to read Berlin street by street: the globe's dots sample
   a map of the city (world-map.ts, u_city) at its true size, so the city
   only fills the card once you have dug far into Europe. */
export const MAX_SCALE = 3000;
/* About here all of Berlin fills a card: the zoom egg. */
export const BERLIN_SCALE = 500;
/* The whole globe as it first shows, before the spin. */
export const WORLD_CENTRE: readonly [number, number] = [8, 20];
/* The globe's radius at scale 1, as a share of the map's shorter side. */
export const GLOBE_FILL = 0.44;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const RAD = Math.PI / 180;

/* Where the globe faces, as the longitude and latitude at its centre,
   and how close (1 shows the whole globe). */
export type Camera = { centre: [number, number]; scale: number };

/* The opening, as one camera at `now`. The globe turns eastward
   `SPINS` whole times and comes to rest facing the pin, easing out so it
   slows into place; the tilt eases to the pin's latitude alongside it;
   the zoom waits for the first turn, then leans in evenly in log space.
   It stays a globe throughout. Waits out the card's open delay; under
   reduced motion it is there at once. */
export function flight(from: Camera, to: Camera, openedAt: number, now: number, reduced = false): Camera {
  const t = reduced ? 1 : clamp01((now - openedAt - OPEN_DELAY_MS) / ZOOM_MS);
  const spin = easeOut(t);
  const lonStart = to.centre[0] - 360 * SPINS + wrap(from.centre[0] - to.centre[0]);
  const lon = lonStart + (to.centre[0] - lonStart) * spin;
  const lat = from.centre[1] + (to.centre[1] - from.centre[1]) * easeInOut(t);
  const z = easeInOut(clamp01((t - 0.35) / 0.65));
  const scale = from.scale * (to.scale / from.scale) ** z;
  return { centre: [t >= 1 ? to.centre[0] : wrap(lon), lat], scale };
}

/* Longitude folded into [-180, 180). */
export function wrap(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/* The globe's radius in CSS pixels, for a map of this size at `scale`. */
export function globeRadius(width: number, height: number, scale: number): number {
  return Math.min(width, height) * GLOBE_FILL * scale;
}

/* Where a place stands on the globe's face, as an orthographic
   projection: x right and y up, in globe radii from the centre, and
   whether it faces the reader. */
export function project(camera: Camera, lonlat: readonly [number, number]): { x: number; y: number; visible: boolean } {
  const [lon0, lat0] = [camera.centre[0] * RAD, camera.centre[1] * RAD];
  const [lon, lat] = [lonlat[0] * RAD, lonlat[1] * RAD];
  const d = lon - lon0;
  return {
    x: Math.cos(lat) * Math.sin(d),
    y: Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(d),
    visible: Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(d) > 0,
  };
}

/* A camera that shows two places at once, with room around them: facing
   the middle of the two (the short way round), as close as both allow. */
export function framing(a: readonly [number, number], b: readonly [number, number]): Camera {
  const dLon = wrap(b[0] - a[0]);
  const centre: [number, number] = [wrap(a[0] + dLon / 2), (a[1] + b[1]) / 2];
  /* Half the angle between them, plus a margin, must fit in the view's
     shorter half (the card is twice as wide as tall, so height binds). */
  const half = distanceKm(a, b) / 6371 / 2 + 0.25;
  const scale = half >= Math.PI / 2 ? MIN_SCALE : 1 / (GLOBE_FILL * 2 * Math.sin(half));
  return clampCamera({ centre, scale: Math.min(CLOSE, scale) });
}

/* Whether the opening is over. */
export function landed(openedAt: number, now: number, reduced = false): boolean {
  return reduced || now - openedAt - OPEN_DELAY_MS >= ZOOM_MS;
}

/* Degrees of the globe per CSS pixel at its centre. */
export function degPerPx(width: number, height: number, scale: number): number {
  return 1 / RAD / Math.max(globeRadius(width, height, scale), 1);
}

/* Keeps the globe sane: latitude short of the poles, longitude wrapped,
   the scale within its bounds. */
export function clampCamera(camera: Camera): Camera {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, camera.scale));
  const lat = Math.min(80, Math.max(-80, camera.centre[1]));
  return { centre: [wrap(camera.centre[0]), lat], scale };
}

/* A drag of (dx, dy) CSS pixels turns the globe with the pointer. */
export function pan(camera: Camera, dx: number, dy: number, width: number, height: number): Camera {
  const d = degPerPx(width, height, camera.scale);
  return clampCamera({ centre: [camera.centre[0] - dx * d, camera.centre[1] + dy * d], scale: camera.scale });
}

/* Zooms by `factor` toward a point (x, y) CSS pixels from the centre, so
   the place under the pointer drifts toward the middle a little as you go
   in, the way a globe app feels. */
export function zoomAt(camera: Camera, factor: number, x: number, y: number, width: number, height: number): Camera {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, camera.scale * factor));
  const shift = 1 - camera.scale / scale;
  const d = degPerPx(width, height, camera.scale);
  return clampCamera({ centre: [camera.centre[0] + x * d * shift, camera.centre[1] - y * d * shift], scale });
}

/* "52.52° N, 13.41° E": two decimals, hemispheres by letter. */
export function formatLonLat([lon, lat]: readonly [number, number]): string {
  const part = (value: number, positive: string, negative: string) =>
    `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
  return `${part(lat, "N", "S")}, ${part(lon, "E", "W")}`;
}

/* Great-circle distance in km between two [lon, lat] points. */
export function distanceKm(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* The footer card's line on how far the reader is from Berlin: "Next
   door" within 30 km, the distance beyond it, and nothing to say when
   the Worker could not place them. */
export function distanceLine(km: number | null): string | null {
  if (km === null || !Number.isFinite(km)) return null;
  if (km < 30) return "Next door";
  return `${km.toLocaleString("en-US")} km away`;
}

/* How much of the map has turned into pretzels after `clicks` clicks on
   the card's pretzel: the land first, a little at a time, then the sea,
   until by the eighth the whole map is pretzels. */
export const PRETZEL_CLICKS = 8;
export function pretzelShare(clicks: number): number {
  if (!(clicks > 0)) return 0;
  return Math.min(1, (clicks / PRETZEL_CLICKS) ** 1.2);
}

/* A new tilt for the pretzel at each click, between -24° and 24°, never
   within 8° of the last, so every click visibly turns it. */
export function nextTilt(last: number, random: () => number = Math.random): number {
  for (let tries = 0; tries < 8; tries += 1) {
    const tilt = Math.round((random() * 2 - 1) * 24);
    if (Math.abs(tilt - last) >= 8) return tilt;
  }
  return last > 0 ? last - 16 : last + 16;
}

/* The first line of the clock card: where the reader is.
   - The Worker's city, when it named one: "You, in Paris".
   - When the Worker placed the reader on the map but named no city, the
     line says only "You": the distance under it tells how far, and the
     browser's time zone (often a city hundreds of km away, or Berlin's
     for a whole country) would contradict it.
   - With no location at all, the city the time zone is named after, as
     the one hint there is: "Europe/Lisbon" reads "You, in Lisbon". */
export function youLine(you: { city: string } | null, zone: string | null): string {
  const city = you?.city.trim();
  if (city) return `You, in ${city}`;
  if (you) return "You";
  const fromZone = zone?.includes("/") ? zone.split("/").pop()?.replaceAll("_", " ") : "";
  return fromZone ? `You, in ${fromZone}` : "You";
}

/* Two fingers on the globe, as one step from where they were (`from`) to
   where they are (`to`), each point measured from the map's centre. The
   globe moves with the fingers' midpoint, so the place between them
   stays between them, and zooms by how much further apart they are, about
   that midpoint. Fingers on top of each other only move it. */
export type Finger = { x: number; y: number };
export function pinch(
  camera: Camera,
  from: readonly [Finger, Finger],
  to: readonly [Finger, Finger],
  width: number,
  height: number,
): Camera {
  const was = Math.hypot(from[1].x - from[0].x, from[1].y - from[0].y);
  const now = Math.hypot(to[1].x - to[0].x, to[1].y - to[0].y);
  const a = { x: (from[0].x + from[1].x) / 2, y: (from[0].y + from[1].y) / 2 };
  const b = { x: (to[0].x + to[1].x) / 2, y: (to[0].y + to[1].y) / 2 };
  const moved = pan(camera, b.x - a.x, b.y - a.y, width, height);
  return was > 0 && now > 0 ? zoomAt(moved, now / was, b.x, b.y, width, height) : moved;
}

/* A double tap zooms in this much toward the tap, gliding over GLIDE_MS. */
export const DOUBLE_TAP_ZOOM = 2.5;
export const GLIDE_MS = 260;

/* The camera partway through a short glide from `from` to `to`, started
   at `startedAt`: easing out, the zoom even in log space, the longitude
   the short way round. Under reduced motion it is there at once. */
export function glide(from: Camera, to: Camera, startedAt: number, now: number, reduced = false): Camera {
  const t = reduced ? 1 : easeOut(clamp01((now - startedAt) / GLIDE_MS));
  const lon = from.centre[0] + wrap(to.centre[0] - from.centre[0]) * t;
  const lat = from.centre[1] + (to.centre[1] - from.centre[1]) * t;
  const scale = from.scale * (to.scale / from.scale) ** t;
  return clampCamera({ centre: [lon, lat], scale });
}
