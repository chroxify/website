/* A grain dissolve between two stills: the next one comes through in
   clumps of fine grain, like film developing, rather than as a flat fade.

   Uniforms beyond the built-ins (see shader.tsx):
     u_from, u_to   sampler2D  the still it leaves and the one it reveals,
                               with u_from_size and u_to_size
     u_progress     float      0 shows u_from, 1 shows u_to
     u_fit          float      0 contains the still, centred; 1 covers the
                               box from the still's top (a page screenshot);
                               2 covers it from the centre (a craft's card)
     u_color0       vec3       the frame behind a contained still */
/* GLSL ES 1.00, so it runs on WebGL1 as well as WebGL2. */
export const DISSOLVE = /* glsl */ `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_dpr;
uniform vec3 u_color0;
uniform sampler2D u_from;
uniform sampler2D u_to;
uniform vec2 u_from_size;
uniform vec2 u_to_size;
uniform float u_progress;
uniform float u_fit;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

/* One still, fitted into the box the way CSS object-fit would, over the
   frame colour; the frame shows where the still does not reach. */
vec3 still(sampler2D image, vec2 size) {
  if (size.x < 1.0 || size.y < 1.0) return u_color0;
  vec2 box = u_resolution;
  float scale = u_fit > 0.5 ? max(box.x / size.x, box.y / size.y) : min(box.x / size.x, box.y / size.y);
  vec2 drawn = size * scale;
  /* Centred across; down, top-aligned only for a page screenshot. */
  vec2 origin = vec2((box.x - drawn.x) * 0.5, u_fit > 0.5 && u_fit < 1.5 ? box.y - drawn.y : (box.y - drawn.y) * 0.5);
  vec2 uv = (gl_FragCoord.xy - origin) / drawn;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return u_color0;
  vec4 texel = texture2D(image, uv);
  return mix(u_color0, texel.rgb, texel.a);
}

void main() {
  vec3 to = still(u_to, u_to_size);
  if (u_progress >= 1.0) {
    gl_FragColor = vec4(to, 1.0);
    return;
  }
  vec3 from = still(u_from, u_from_size);

  /* The threshold each spot reveals at: soft clumps a few dozen pixels
     across, broken up by grain two CSS pixels wide. */
  vec2 css = gl_FragCoord.xy / max(u_dpr, 1.0);
  float threshold = mix(noise(css / 28.0), hash12(floor(css / 2.0)), 0.35);
  float width = 0.12;
  float reveal = smoothstep(threshold, threshold + width, u_progress * (1.0 + width));

  /* The front of the dissolve is drawn in a contrasting grey, so the grain
     reads on any still: light over a dark picture, a darker grey over a
     light one, chosen per pixel from what is under it. A light still
     dissolving into a dark one turns its grain over halfway through. */
  float front = reveal * (1.0 - reveal) * 4.0;
  vec3 color = mix(from, to, reveal);
  float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
  vec3 grain = mix(vec3(0.86), vec3(0.5), smoothstep(0.32, 0.62, lum));
  color = mix(color, grain, front * 0.6);
  gl_FragColor = vec4(color, 1.0);
}
`;
