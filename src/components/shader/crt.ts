/* The arcade's CRT glass (shell/eggs.tsx, Arcade): drawn over the live
   page on the cabinet's screen with the Shader primitive's `transparent`
   mode, so the page shows through it the way a picture shows through the
   front of an old tube.

   It darkens and tints in premultiplied alpha, never covers: an aperture
   grille of red, green and blue stripes, scanlines that breathe with a
   slow flicker, a bright band that rolls down the tube now and then and a
   little noise. No vignette and no dark corners: the picture fills the
   glass edge to edge. */
export const CRT = /* glsl */ `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_dpr;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / u_resolution;
  vec2 css = frag / max(u_dpr, 1.0);

  /* Scanlines every 3 CSS px, breathing with a slow 50 Hz-ish flicker. */
  float line = 0.5 + 0.5 * cos(css.y * 2.0944);
  float flicker = 0.92 + 0.08 * sin(u_time * 47.0) * sin(u_time * 3.1);
  float scan = (1.0 - line) * 0.22 * flicker;

  /* Aperture grille: one stripe of red, green, blue per CSS px. */
  float k = mod(floor(css.x), 3.0);
  vec3 mask = k < 1.0 ? vec3(0.0, 0.22, 0.22) : k < 2.0 ? vec3(0.22, 0.0, 0.22) : vec3(0.22, 0.22, 0.0);

  /* A brighter band rolls down the tube every few seconds. */
  float roll = fract(u_time * 0.11);
  float band = exp(-pow((1.0 - uv.y - roll) * 9.0, 2.0)) * 0.10;

  float noise = (hash(css + floor(u_time * 24.0)) - 0.5) * 0.07;

  /* Darkening as alpha (black over the page), tint as colour. */
  float dark = clamp(scan + noise * 0.5 - band, 0.0, 1.0);
  vec3 tint = mask * (1.0 - dark) * 0.35 + vec3(0.95, 1.0, 0.92) * band * 0.6;
  float alpha = clamp(dark + (mask.r + mask.g + mask.b) * 0.12, 0.0, 1.0);
  /* Premultiplied: colour already carries its alpha. */
  gl_FragColor = vec4(tint * alpha, alpha);
}
`;
