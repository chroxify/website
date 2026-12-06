/* A slow, warped gradient with film grain: two neutral tones drifting
   through each other and the accent glowing where they fold. Meant to sit
   behind content, so it moves at walking pace and stays low in contrast.

   Uniforms beyond the built-ins (see shader.tsx):
     u_color0  base tone      u_color1  second tone    u_color2  accent
     u_grain   grain strength, 0–0.1
     u_speed   time scale; 1 is the intended pace */
/* GLSL ES 1.00, so it runs on WebGL1 as well as WebGL2. It asks for highp
   and settles for mediump, the precision every GPU guarantees. */
export const GRAIN_GRADIENT = /* glsl */ `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_dpr;
uniform vec2 u_pointer;
uniform vec3 u_color0;
uniform vec3 u_color1;
uniform vec3 u_color2;
uniform float u_grain;
uniform float u_speed;

/* Hash without sine (Dave Hoskins): stable across GPUs, unlike sin(). */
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

/* Four octaves, each turned a little so the grid never lines up. */
float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p = turn * p * 2.0 + 11.7;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 p = vec2(uv.x * u_resolution.x / u_resolution.y, uv.y);
  float t = u_time * 0.04 * u_speed;

  /* The pointer leans the field a few percent, never more. */
  vec2 lean = (u_pointer - 0.5) * 0.12;

  /* Domain warp: noise displacing noise gives the slow folding look. */
  vec2 q = vec2(fbm(p * 1.3 + vec2(0.0, t)), fbm(p * 1.3 + vec2(5.2, -t * 0.8)));
  float f = fbm(p * 1.1 + q * 1.7 + lean + vec2(t * 0.35, 0.0));

  vec3 color = mix(u_color0, u_color1, smoothstep(0.28, 0.78, f));
  float glow = smoothstep(0.52, 0.92, f + q.x * 0.3) * smoothstep(0.0, 0.9, uv.x * 0.6 + (1.0 - uv.y) * 0.6);
  color = mix(color, u_color2, glow * 0.6);

  /* Grain in CSS pixels, re-rolled twelve times a second: it reads as
     texture, and it dithers away the banding of a soft gradient. It is
     scaled by brightness, because the same step reads far stronger on a
     dark field than a light one. */
  vec2 cell = floor(gl_FragCoord.xy / max(u_dpr, 1.0));
  float grain = hash12(cell + floor(u_time * 12.0) * 17.0) - 0.5;
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color += grain * u_grain * mix(0.45, 1.0, luma);

  gl_FragColor = vec4(color, 1.0);
}
`;

/* The colours and settings the sample is tuned for. */
export const GRAIN_GRADIENT_DEFAULTS = {
  colors: ["--shader-base", "--shader-fold", "--shader-glow"],
  uniforms: { u_grain: 0.035, u_speed: 1 },
} as const;
