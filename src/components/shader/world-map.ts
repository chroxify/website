/* A dotted globe for the place cards (home/place-card.tsx and the
   footer's clock).

   The land is a 360 × 140 mask (one pixel per degree, from 80° N to
   60° S; src/assets/map/land.png, rasterised from Natural Earth's 1:110m
   land). The globe is drawn in orthographic projection: each pixel on its
   face is turned back into a longitude and latitude, and the dots sit on
   a grid fixed to the globe, so they turn with it. As the reader zooms
   the grid gets finer by halves, the next level fading in, so the dots
   keep a steady size on screen.

   A camera (`u_centre`, `u_scale`) says which way the globe faces and how
   close it is (lib/place.ts). The card spins it toward the pin, then the
   reader can turn and zoom it. A second pin (`u_pin2`) marks the
   visitor. `u_pretzel` turns a share of the globe's dots into pretzels (an
   Easter egg): each pretzel stands on a dot of the globe's own grid (every third),
   so it turns, shrinks toward the rim and hides with the globe like the
   dots it replaces; the land turns first, then the sea, and at 1 there is
   not a dot left. Drawn from the `u_pretzel_img` texture.

   Around Berlin the dots read a second mask, `u_city` (src/assets/map/
   berlin.png, rasterised from OpenStreetMap over 13.05–13.80° E,
   52.30–52.70° N): red is the city (half) and its main roads (full), green
   its water, blue its forests and parks. Only those dots change; the rest
   of the box is plain land, so the city shows by its own outline. It is drawn at true size, so at
   the globe's usual zoom it is a few dots of land; zoom far in and the
   same dots resolve into the Havel, the Spree, the lakes, the green and
   the roads, on the globe itself rather than as a picture laid on top.

   Uniforms beyond the built-ins (see shader.tsx):
     u_land, u_land_size          the mask
     u_city, u_city_size          Berlin, up close
     u_pretzel_img, _size         a pretzel, drawn once to a canvas
     u_pin, u_pin2                vec2   pins, as longitude and latitude
     u_has_pin2                   float  1 when the second pin is shown
     u_centre                     vec2   where the globe faces, lon and lat
     u_scale                      float  1 shows the whole globe
     u_pretzel                    float  share of the dots in pretzels
     u_color0 … u_color3          card, land, sea, accent */
/* GLSL ES 1.00, so it runs on WebGL1 as well as WebGL2. */
export const WORLD_MAP = /* glsl */ `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_dpr;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;
uniform vec3 u_color3;
uniform sampler2D u_land;
uniform vec2 u_land_size;
uniform sampler2D u_city;
uniform vec2 u_city_size;
uniform sampler2D u_pretzel_img;
uniform vec2 u_pretzel_img_size;
uniform vec2 u_pin;
uniform vec2 u_pin2;
uniform float u_has_pin2;
uniform vec2 u_centre;
uniform float u_scale;
uniform float u_pretzel;

const float PI = 3.14159265;
const float RAD = 0.01745329;
const float FILL = 0.44;
const float SPACING = 4.2;
/* Pretzels stand on every PRETZEL_EVERY-th dot of the grid, so each one
   sits exactly where a dot was. */
const float PRETZEL_EVERY = 3.0;

float land(vec2 lonlat) {
  if (u_land_size.x < 1.0) return 0.0;
  vec2 uv = vec2((lonlat.x + 180.0) / 360.0, (lonlat.y + 60.0) / 140.0);
  if (uv.y < 0.0 || uv.y > 1.0) return 0.0;
  uv.x = fract(uv.x);
  return texture2D(u_land, uv).r;
}

/* A dot's colour, size and strength. Inside Berlin's box the city mask
   decides, but only where it has something to say: the city, its main
   roads, its water and its green. Every other dot in the box is drawn
   exactly like plain land, so the box itself never shows; only the city's
   own outline does. The water, which the box cuts straight across, fades
   out over the box's outer edge. */
void look(vec2 at, float isLand, out vec3 c, out float size, out float strength) {
  c = mix(u_color2, u_color1, isLand);
  size = mix(0.5, 0.9, isLand);
  strength = mix(0.65, 1.0, isLand);
  if (u_city_size.x < 1.0) return;
  vec2 uv = vec2((at.x - 13.05) / 0.75, (at.y - 52.3) / 0.4);
  float inside = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  if (inside <= 0.0) return;
  vec3 m = texture2D(u_city, uv).rgb;
  float edge = smoothstep(0.0, 0.14, inside);
  float inCity = step(0.3, m.r) * edge;
  float road = step(0.8, m.r) * edge;
  float water = step(0.5, m.g) * edge;
  /* Green only inside the city: the forests out in Brandenburg stay
     plain land, so nothing hints at the box. */
  float green = step(0.5, m.b) * step(0.3, m.r) * (1.0 - step(0.5, m.g)) * edge;
  /* The city: the same land dots a touch larger and warmed toward the
     accent, so its outline reads against the country around it. */
  c = mix(c, mix(u_color1, u_color3, 0.28), inCity);
  size = mix(size, 1.0, inCity);
  /* Parks and forests: smaller, with a quiet tint. */
  c = mix(c, mix(u_color1, u_color3, 0.12), green);
  size = mix(size, 0.7, green);
  strength = mix(strength, 0.8, green);
  /* The main roads: brighter lines through the city. */
  c = mix(c, mix(u_color1, u_color3, 0.6), road);
  size = mix(size, 1.05, road);
  /* The Havel, the Spree and the lakes in the accent. */
  c = mix(c, u_color3, water);
  size = mix(size, 1.0, water);
  strength = mix(strength, 1.0, water);
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

/* A place on the globe's face, in globe radii; z > 0 faces the reader. */
vec3 project(vec2 lonlat) {
  float lat0 = u_centre.y * RAD;
  float lat = lonlat.y * RAD;
  float d = (lonlat.x - u_centre.x) * RAD;
  return vec3(
    cos(lat) * sin(d),
    cos(lat0) * sin(lat) - sin(lat0) * cos(lat) * cos(d),
    sin(lat0) * sin(lat) + cos(lat0) * cos(lat) * cos(d)
  );
}

/* The point of the globe under a spot on its face (q in globe radii). */
vec2 unproject(vec2 q, float z) {
  float lat0 = u_centre.y * RAD;
  float lat = asin(clamp(z * sin(lat0) + q.y * cos(lat0), -1.0, 1.0));
  float lon = atan(q.x, z * cos(lat0) - q.y * sin(lat0));
  return vec2(u_centre.x + lon / RAD, lat / RAD);
}

/* The dot nearest a point on one grid level: its distance on screen in
   CSS pixels, whether it stands on land, and where it is on the globe. */
vec4 dotAt(vec2 lonlat, float gap, vec2 css, vec2 mid, float R) {
  float row = floor(lonlat.y / gap + 0.5) * gap;
  float lonStep = gap / max(cos(row * RAD), 0.08);
  float col = floor(lonlat.x / lonStep + 0.5) * lonStep;
  vec2 at = vec2(col, row);
  vec3 p = project(at);
  vec2 screen = mid + p.xy * R;
  return vec4(length(css - screen), step(0.5, land(at)), at);
}

/* The pretzel cell a place falls in: the nearest point of the pretzel
   grid, which is the dot grid taken every PRETZEL_EVERY dots. */
vec2 pretzelCell(vec2 lonlat, float pGap) {
  float row = floor(lonlat.y / pGap + 0.5) * pGap;
  float cellStep = pGap / max(cos(row * RAD), 0.08);
  return vec2(floor(lonlat.x / cellStep + 0.5) * cellStep, row);
}

/* How far a pretzel cell has grown (0 to 1): the land turns first, then
   the sea, each cell at its own moment. */
float pretzelGrown(vec2 cell) {
  float isLand = step(0.5, land(cell));
  float h = (1.0 - isLand) * 0.47 + hash(cell * 7.13 + 3.1) * 0.45 + 0.02;
  return smoothstep(h, h + 0.05, u_pretzel);
}

/* A pin: a ring that keeps spreading out, and a solid dot with a light rim. */
vec3 pin(vec3 color, float r, float aa, float phase) {
  float wave = fract(u_time / 2.2 + phase);
  float ringRadius = mix(4.0, 22.0, wave);
  float ring = (1.0 - smoothstep(0.0, 1.2, abs(r - ringRadius))) * (1.0 - wave) * 0.7;
  color = mix(color, u_color3, ring);
  color = mix(color, u_color3, (1.0 - smoothstep(4.0, 9.0, r)) * 0.18);
  color = mix(color, u_color0, 1.0 - smoothstep(4.2 - aa, 4.2 + aa, r));
  return mix(color, u_color3, 1.0 - smoothstep(3.0 - aa, 3.0 + aa, r));
}

vec3 pinOn(vec3 color, vec2 lonlat, vec2 css, vec2 mid, float R, float aa, float phase) {
  vec3 p = project(lonlat);
  if (p.z <= 0.0) return color;
  return pin(color, length(css - (mid + p.xy * R)), aa, phase);
}

void main() {
  float dpr = max(u_dpr, 1.0);
  vec2 box = u_resolution / dpr;
  vec2 css = gl_FragCoord.xy / dpr;
  vec2 mid = box * 0.5;
  float aa = 0.75 / dpr;
  float R = min(box.x, box.y) * FILL * max(u_scale, 0.01);

  vec2 q = (css - mid) / R;
  float rho = length(q);
  vec3 color = u_color0;

  if (rho < 1.0) {
    float z = sqrt(1.0 - rho * rho);
    vec2 here = unproject(q, z);

    /* The grid level for this zoom: degrees between dots so they sit
       SPACING pixels apart at the centre, rounded down to a power of two,
       the finer level fading in as the reader zooms toward it. */
    float want = SPACING / R / RAD;
    float level = log2(want);
    float coarse = exp2(ceil(level));
    float blend = ceil(level) - level;
    float pGap = coarse * PRETZEL_EVERY;
    vec4 a = dotAt(here, coarse, css, mid, R);
    vec4 b = dotAt(here, coarse * 0.5, css, mid, R);

    /* A dot whose pretzel cell has grown is gone, whole: the pretzel has
       taken its place. */
    float keepA = 1.0 - step(0.01, pretzelGrown(pretzelCell(a.zw, pGap)));
    float keepB = 1.0 - step(0.01, pretzelGrown(pretzelCell(b.zw, pGap)));

    /* Dots shrink toward the rim with the globe's curve. */
    float shade = mix(0.35, 1.0, z);
    vec3 ca; float sa; float ta;
    vec3 cb; float sb; float tb;
    look(a.zw, a.y, ca, sa, ta);
    look(b.zw, b.y, cb, sb, tb);
    float ra = sa * mix(0.6, 1.0, z);
    float rb = sb * mix(0.6, 1.0, z);
    float ma = 1.0 - smoothstep(ra - aa, ra + aa, a.x);
    float mb = (1.0 - smoothstep(rb - aa, rb + aa, b.x)) * blend;
    color = mix(color, ca, ma * ta * shade * keepA);
    color = mix(color, cb, mb * tb * shade * keepB);

    /* The pretzels: each one is drawn whole from its own point on the
       globe, so it turns and tilts with the dots and is never cut at the
       edge of its cell. The nine nearest cells cover every pretzel that
       can reach this pixel. */
    if (u_pretzel > 0.0 && u_pretzel_img_size.x > 0.0) {
      float px = pGap * RAD * R;
      float full = clamp(px * 0.78, 8.0, 22.0);
      float hit = 0.0;
      vec3 ink = color;
      for (int dy = -1; dy <= 1; dy++) {
        float row = floor(here.y / pGap + 0.5) * pGap + float(dy) * pGap;
        float cellStep = pGap / max(cos(row * RAD), 0.08);
        for (int dx = -1; dx <= 1; dx++) {
          vec2 cell = vec2(floor(here.x / cellStep + 0.5) * cellStep + float(dx) * cellStep, row);
          float grown = pretzelGrown(cell);
          if (grown <= 0.0) continue;
          vec3 pp = project(cell);
          if (pp.z <= 0.0) continue;
          float size = full * mix(0.55, 1.0, pp.z) * grown;
          vec2 uv = (css - (mid + pp.xy * R)) / size + 0.5;
          if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue;
          vec4 img = texture2D(u_pretzel_img, uv);
          float isLand = step(0.5, land(cell));
          float alpha = img.a * mix(0.55, 1.0, isLand) * mix(0.5, 1.0, pp.z);
          if (alpha > hit) {
            hit = alpha;
            ink = img.rgb;
          }
        }
      }
      color = mix(color, ink, hit);
    }
  }

  /* A hairline rim, so the globe reads as a ball at every zoom. */
  float rim = (1.0 - smoothstep(0.0, 1.0, abs(rho * R - R) / max(aa * 1.5, 0.5))) * 0.35;
  color = mix(color, u_color2, rim);

  color = pinOn(color, u_pin, css, mid, R, aa, 0.0);
  if (u_has_pin2 > 0.5) color = pinOn(color, u_pin2, css, mid, R, aa, 0.5);
  gl_FragColor = vec4(color, 1.0);
}
`;

/* Berlin, as longitude and latitude. */
export const BERLIN_LONLAT = [13.405, 52.52] as const;

/* A pretzel, drawn once to a canvas, as a texture URL for u_pretzel_img. */
let pretzel: string | null = null;
export function pretzelImage(): string | null {
  if (pretzel || typeof document === "undefined") return pretzel;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.font = '52px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("\u{1F968}", 32, 36);
  pretzel = canvas.toDataURL();
  return pretzel;
}
