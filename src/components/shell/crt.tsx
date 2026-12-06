import { type ReactNode, useEffect, useRef } from "react";
import {
  drift,
  type Drifter,
  launch,
  LOGO_WIDTH,
  nextTint,
  power,
  POWER_OFF_S,
  TINTS,
  TV_WIDTH,
} from "@/lib/screensaver";

/* The screensaver's picture (screensaver.tsx), in its own chunk: the whole
   screen becomes an old CRT set showing a DVD player's idle logo, the
   site's Open Graph card, drifting and bouncing off the edges, a new
   phosphor colour at each one, while it waits to land in a corner.

   Two passes. A small 2D canvas at the TV's own resolution (TV_WIDTH
   across) draws the picture: the dark screen, the tinted logo and the
   on-screen display. A WebGL pass then shows it as a tube would: the
   glass bulges, every line of the picture is a scan line, each pixel is
   three phosphor stripes, bright parts bloom and bleed colour at the
   edges, and static crawls over all of it. The set switches on through a
   bright line and off the same way. Without WebGL the picture is shown
   flat, pixels kept square, under plain scan lines. */

const OG_URL = "/og.png";
const OG_ASPECT = 630 / 1200;
/* The logo's speed on the TV, in its pixels per second, on each axis. */
const SPEED = 58;

const VERTEX = `attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const FRAGMENT = `precision mediump float;
uniform sampler2D u_picture;
uniform vec2 u_resolution;
uniform vec2 u_tv;
uniform float u_time;
uniform vec3 u_power;

const float PI = 3.14159265;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

/* The glass bulges: the picture bends away toward the corners. */
vec2 bulge(vec2 uv) {
  uv = uv * 2.0 - 1.0;
  vec2 offset = abs(uv.yx) / vec2(5.6, 4.4);
  uv = uv + uv * offset * offset;
  return uv * 0.5 + 0.5;
}

vec3 picture(vec2 uv) {
  return texture2D(u_picture, vec2(uv.x, 1.0 - uv.y)).rgb;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 tube = bulge(uv);

  /* The set's power: the picture opens from (and folds into) a line. */
  vec2 p = tube - 0.5;
  p.x /= max(u_power.x, 0.0005);
  p.y /= max(u_power.y, 0.0005);
  vec2 tuv = p + 0.5;

  /* Off the glass: the dark bezel, with a faint lip of light at its edge. */
  vec2 edge = min(tube, 1.0 - tube);
  float glass = smoothstep(0.0, 0.012, min(edge.x, edge.y));
  if (tuv.x < 0.0 || tuv.y < 0.0 || tuv.x > 1.0 || tuv.y > 1.0 || glass <= 0.0) {
    float line = u_power.y < 0.02 ? exp(-abs(p.y * u_power.y) * 900.0) * step(abs(p.x * u_power.x), 0.5) : 0.0;
    gl_FragColor = vec4(vec3(0.008, 0.009, 0.012) + vec3(0.8, 0.85, 1.0) * line * u_power.x * 1.4, 1.0);
    return;
  }

  /* Colour bleeds a little sideways, red one way and blue the other. */
  vec2 texel = 1.0 / u_tv;
  float split = texel.x * 0.9;
  vec3 color = vec3(picture(tuv + vec2(split, 0.0)).r, picture(tuv).g, picture(tuv - vec2(split, 0.0)).b);

  /* Bloom: bright parts glow past their edges. */
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * PI / 4.0;
    glow += picture(tuv + vec2(cos(a), sin(a)) * texel * 2.4);
    glow += picture(tuv + vec2(cos(a + 0.4), sin(a + 0.4)) * texel * 5.0) * 0.6;
  }
  color += glow / 12.8 * 0.55;

  /* Scan lines: each line of the TV's picture is a lit band with a dark gap. */
  float row = tuv.y * u_tv.y;
  float scan = 0.62 + 0.38 * pow(sin(fract(row) * PI), 1.6);
  color *= scan;

  /* The phosphor mask: every screen pixel is one of three coloured stripes. */
  float stripe = mod(gl_FragCoord.x, 3.0);
  vec3 mask = stripe < 1.0 ? vec3(1.0, 0.72, 0.72) : stripe < 2.0 ? vec3(0.72, 1.0, 0.72) : vec3(0.72, 0.72, 1.0);
  color *= mask * 1.18;

  /* Static crawls over it, a slow bright band rolls down, and the whole
     picture flickers very slightly. */
  float grain = hash(floor(gl_FragCoord.xy / 2.0) + floor(u_time * 24.0) * 13.0);
  color += (grain - 0.5) * 0.07;
  float band = fract(tuv.y * 0.9 - u_time * 0.07);
  color += smoothstep(0.0, 0.06, band) * smoothstep(0.16, 0.06, band) * 0.025;
  color *= 1.0 + 0.012 * sin(u_time * 110.0);

  /* The tube is darker toward its edges and corners, and the glass catches
     a soft reflection in its top left. */
  vec2 v = tube * (1.0 - tube.yx);
  color *= pow(v.x * v.y * 18.0, 0.22);
  float sheen = smoothstep(0.55, 0.0, length((tube - vec2(0.18, 0.86)) * vec2(1.0, 1.6)));
  color += vec3(0.6, 0.7, 0.9) * sheen * 0.025;

  color *= u_power.z;
  gl_FragColor = vec4(color * glass, 1.0);
}`;

export default function Crt({
  leaving,
  onGone,
  onCorner,
}: {
  leaving: boolean;
  onGone: () => void;
  onCorner?: () => void;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const scanRef = useRef<HTMLDivElement>(null);
  const leavingAt = useRef<number | null>(null);
  const gone = useRef(onGone);
  gone.current = onGone;
  const corner = useRef(onCorner);
  corner.current = onCorner;

  useEffect(() => {
    if (leaving && leavingAt.current === null) leavingAt.current = performance.now();
  }, [leaving]);

  useEffect(() => {
    const glCanvas = canvasRef.current;
    const flatCanvas = flatRef.current;
    if (!glCanvas || !flatCanvas) return;
    const tv = document.createElement("canvas");
    const pic = tv.getContext("2d");
    if (!pic) return;

    const og = new Image();
    og.src = OG_URL;

    let tvW = TV_WIDTH;
    let tvH = Math.round((TV_WIDTH * window.innerHeight) / window.innerWidth);
    const logo = { width: LOGO_WIDTH, height: Math.round(LOGO_WIDTH * OG_ASPECT) };
    let d: Drifter = launch(logo, { width: tvW, height: tvH });
    d = { ...d, vx: Math.sign(d.vx) * SPEED, vy: Math.sign(d.vy) * SPEED };
    let tint = 0;
    let corners = 0;
    let cornerAt = Number.NEGATIVE_INFINITY;
    const pointer = { x: Number.NaN, y: Number.NaN };
    let pace = 1;

    const gl = glCanvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
    let program: WebGLProgram | null = null;
    let texture: WebGLTexture | null = null;
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    if (gl) {
      const compile = (type: number, source: string) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
      };
      const vs = compile(gl.VERTEX_SHADER, VERTEX);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      program = gl.createProgram();
      if (program && vs && fs) {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) program = null;
      } else program = null;
      if (program) {
        gl.useProgram(program);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const at = gl.getAttribLocation(program, "a_pos");
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        for (const name of ["u_picture", "u_resolution", "u_tv", "u_time", "u_power"]) {
          uniforms[name] = gl.getUniformLocation(program, name);
        }
      }
    }
    const webgl = Boolean(gl && program);
    const out = webgl ? glCanvas : flatCanvas;
    glCanvas.hidden = !webgl;
    flatCanvas.hidden = webgl;
    if (scanRef.current) scanRef.current.hidden = webgl;

    const size = () => {
      tvH = Math.round((TV_WIDTH * window.innerHeight) / Math.max(window.innerWidth, 1));
      tvW = TV_WIDTH;
      tv.width = tvW;
      tv.height = tvH;
      if (webgl) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        out.width = Math.round(window.innerWidth * dpr);
        out.height = Math.round(window.innerHeight * dpr);
      } else {
        out.width = tvW;
        out.height = tvH;
      }
    };
    size();

    const osd = (text: string, x: number, y: number, align: CanvasTextAlign, alpha = 1) => {
      pic.font = "bold 11px ui-monospace, Menlo, monospace";
      pic.textAlign = align;
      pic.textBaseline = "top";
      pic.fillStyle = `rgb(150 255 180 / ${alpha})`;
      pic.fillText(text, x, y);
    };

    const drawPicture = (now: number) => {
      pic.fillStyle = "rgb(13 15 21)";
      pic.fillRect(0, 0, tvW, tvH);
      const [r, g, b] = TINTS[tint] ?? [1, 1, 1];
      pic.save();
      pic.beginPath();
      pic.roundRect(d.x, d.y, logo.width, logo.height, 9);
      pic.clip();
      if (og.complete && og.naturalWidth > 0) pic.drawImage(og, d.x, d.y, logo.width, logo.height);
      else {
        pic.fillStyle = "#fff";
        pic.fillRect(d.x, d.y, logo.width, logo.height);
      }
      /* The phosphor's colour, multiplied in: the white card takes the tint,
         the dark words stay dark. */
      pic.globalCompositeOperation = "multiply";
      pic.fillStyle = `rgb(${r * 255} ${g * 255} ${b * 255})`;
      pic.fillRect(d.x, d.y, logo.width, logo.height);
      pic.restore();

      const flash = Math.max(0, 1 - (now - cornerAt) / 1600);
      osd(corners > 0 ? `CORNER x${corners}` : "WAITING FOR A CORNER", 18, 14, "left");
      osd("AV-1", tvW - 18, 14, "right");
      osd("CLICK OR PRESS ANY KEY", 18, tvH - 26, "left", 0.75);
      if (flash > 0 && Math.floor(now / 160) % 2 === 0) {
        pic.font = "bold 22px ui-monospace, Menlo, monospace";
        pic.textAlign = "center";
        pic.fillStyle = `rgb(150 255 180 / ${flash})`;
        pic.fillText("CORNER!", tvW / 2, tvH / 2 - 11);
      }
    };

    const start = performance.now();
    let last = start;
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;

      /* Under the pointer the logo slows to a crawl, easing there and back. */
      const over =
        pointer.x >= d.x && pointer.x <= d.x + logo.width && pointer.y >= d.y && pointer.y <= d.y + logo.height;
      pace += ((over ? 0.18 : 1) - pace) * Math.min(1, dt * 6);
      const step = drift(d, logo, { width: tvW, height: tvH }, dt * pace);
      d = step.drifter;
      if (step.hitX || step.hitY) tint = nextTint(tint);
      if (step.corner) {
        corners += 1;
        cornerAt = now;
        corner.current?.();
      }
      drawPicture(now);

      const off = leavingAt.current;
      const state = off === null ? power(true, (now - start) / 1000) : power(false, (now - off) / 1000);
      if (off !== null && (now - off) / 1000 >= POWER_OFF_S) {
        cancelAnimationFrame(frame);
        gone.current();
        return;
      }

      if (webgl && gl && program) {
        gl.viewport(0, 0, out.width, out.height);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tv);
        gl.uniform1i(uniforms.u_picture ?? null, 0);
        gl.uniform2f(uniforms.u_resolution ?? null, out.width, out.height);
        gl.uniform2f(uniforms.u_tv ?? null, tvW, tvH);
        gl.uniform1f(uniforms.u_time ?? null, (now - start) / 1000);
        gl.uniform3f(uniforms.u_power ?? null, state.x, state.y, state.glow);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        const ctx = out.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, out.width, out.height);
          ctx.globalAlpha = state.y;
          ctx.drawImage(tv, 0, 0);
        }
      }
    };
    frame = requestAnimationFrame(tick);

    const onMove = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth) * tvW;
      pointer.y = (event.clientY / window.innerHeight) * tvH;
    };
    const onResize = () => size();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} />
      <canvas ref={flatRef} data-flat="" hidden />
      <div ref={scanRef} className="screensaver-scan" hidden />
    </>
  );
}
