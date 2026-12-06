import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import {
  bufferSize,
  isGlsl300,
  cappedPixelRatio,
  fallbackBackground,
  follow,
  ShaderClock,
  type ShaderMode,
  shaderMode,
  textureUnits,
  toUnitRgb,
  type UniformValue,
  uniformKind,
} from "./core";

/* A WebGL canvas that runs one fragment shader over its box.

   Every shader gets these uniforms:
     u_resolution  vec2   drawing buffer size in pixels
     u_time        float  seconds; stops while paused
     u_dpr         float  pixels per CSS pixel (capped)
     u_pointer     vec2   pointer in 0–1, eased; centre when `pointer` is off
     u_color0…n    vec3   the `colors` tokens, resolved in the current theme
   plus any `uniforms` the caller passes, the ones `frameUniforms` returns
   each frame, and for each of `textures` a sampler2D of that name and a
   vec2 `<name>_size`, the image's size in pixels (0 until it loads).

   It is built to be left on a page: it draws only while onscreen and the
   tab is visible, holds one frame under reduced motion, caps its pixel
   ratio, and shows a CSS still made from the same colours when WebGL is
   missing or the shader fails to build.

   A fragment in GLSL ES 1.00 (no #version line, writes gl_FragColor) runs
   everywhere WebGL does: on WebGL2, or on WebGL1 where WebGL2 is off. One
   that starts `#version 300 es` needs WebGL2. */
export type ShaderProps = {
  /* Fragment source: GLSL ES 1.00, or 3.00 starting `#version 300 es`. */
  fragment: string;
  /* Opaque colour tokens, such as "--bg-2", in uniform order. */
  colors?: readonly string[];
  uniforms?: Readonly<Record<string, UniformValue>>;
  /* Uniforms read at every frame drawn, for values that move with time. */
  frameUniforms?: (nowMs: number) => Readonly<Record<string, UniformValue>>;
  /* Images by sampler name. A change redraws, so a held frame shows it;
     the canvas fades in only once every named image has loaded. */
  textures?: Readonly<Record<string, string | null | undefined>>;
  /* Off holds the last frame, as offscreen does. */
  playing?: boolean;
  /* Highest pixel ratio drawn at. */
  maxPixelRatio?: number;
  /* Shader time of the first frame, and of the one frame under reduced motion. */
  startTime?: number;
  /* Lean toward the pointer while it is over the box. */
  pointer?: boolean;
  /* Show the fallback instead of drawing. */
  disabled?: boolean;
  /* Draw on WebGL1 even where WebGL2 exists, to check a 1.00 shader the
     way a browser without WebGL2 runs it. */
  webgl1?: boolean;
  /* CSS background shown before the first frame and in fallback. */
  fallback?: string;
  /* Describes the image for screen readers; without it the box is decorative. */
  label?: string;
  onModeChange?: (mode: ShaderMode) => void;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  /* The box's element: a span where it sits inside a paragraph. */
  as?: "div" | "span";
  /* Draw with alpha, premultiplied, so what is under the box shows
     through: for an overlay such as the arcade's CRT glass. */
  transparent?: boolean;
};

/* One triangle that covers the clip space; the version matches the
   fragment's, since a program cannot mix them. */
const VERTEX_100 = `attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;
const VERTEX_300 = `#version 300 es
in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;
const TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3]);

const CONTEXT: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: "low-power",
};

/* WebGL2 where it exists; WebGL1 for a 1.00 shader where it does not. The
   two share every call this file makes, so it uses the WebGL1 type. */
function getContext(
  canvas: HTMLCanvasElement,
  needsWebGL2: boolean,
  webgl1: boolean,
  transparent = false,
): WebGLRenderingContext | null {
  const attrs: WebGLContextAttributes = transparent ? { ...CONTEXT, alpha: true, premultipliedAlpha: true } : CONTEXT;
  if (webgl1) return needsWebGL2 ? null : canvas.getContext("webgl", attrs);
  const gl2 = canvas.getContext("webgl2", attrs);
  if (gl2) return gl2 as unknown as WebGLRenderingContext;
  if (needsWebGL2) return null;
  return canvas.getContext("webgl", attrs);
}

export function Shader({
  fragment,
  colors = [],
  uniforms,
  frameUniforms,
  textures,
  playing = true,
  maxPixelRatio = 1.5,
  startTime = 0,
  pointer = false,
  disabled = false,
  webgl1 = false,
  fallback,
  label,
  onModeChange,
  className,
  style,
  children,
  as: Box = "div",
  transparent = false,
}: ShaderProps) {
  const boxRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<ShaderMode>(disabled ? "fallback" : "paused");
  const [drawn, setDrawn] = useState(false);

  /* Read through refs, so new values reach the running loop without
     rebuilding the program. */
  const live = useRef({ colors, uniforms, frameUniforms, textures, playing, maxPixelRatio, startTime, pointer, onModeChange });
  live.current = { colors, uniforms, frameUniforms, textures, playing, maxPixelRatio, startTime, pointer, onModeChange };
  const colorKey = colors.join(",");
  const textureKey = textures ? JSON.stringify(textures) : "";
  /* The running effect's update and redraw, for the effects below. */
  const control = useRef<{ update: () => void; redraw: () => void } | null>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;

    const report = (next: ShaderMode) => {
      setMode(next);
      live.current.onModeChange?.(next);
    };

    if (disabled) {
      report("fallback");
      setDrawn(false);
      return;
    }

    const glsl300 = isGlsl300(fragment);
    const gl = getContext(canvas, glsl300, webgl1, transparent);
    const program = gl ? buildProgram(gl, glsl300 ? VERTEX_300 : VERTEX_100, fragment) : null;
    if (!gl || !program) {
      report("fallback");
      setDrawn(false);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, TRIANGLE, gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    const locations = new Map<string, WebGLUniformLocation | null>();
    const location = (name: string) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name) ?? null;
    };

    /* Images load once per src and stay for the canvas's life. */
    const images = new Map<string, { texture: WebGLTexture | null; width: number; height: number; ready: boolean }>();
    const image = (src: string) => {
      const known = images.get(src);
      if (known) return known;
      const entry = { texture: gl.createTexture(), width: 0, height: 0, ready: false };
      images.set(src, entry);
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        /* A strict-mode remount or a new fragment freed this texture. */
        if (lost || disposed) return;
        gl.bindTexture(gl.TEXTURE_2D, entry.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        /* No mipmaps and clamped edges: what WebGL1 allows for any size. */
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        entry.width = img.naturalWidth;
        entry.height = img.naturalHeight;
        entry.ready = true;
        redraw();
      };
      img.src = src;
      return entry;
    };

    let palette = resolveColors(box, live.current.colors);
    let ratio = 1;
    const clock = new ShaderClock(live.current.startTime);
    const pointerAt = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    let lastFrame = 0;
    let frame = 0;
    let lost = false;
    let disposed = false;
    let shown = false;
    const state = {
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      onscreen: false,
      pageVisible: document.visibilityState === "visible",
    };
    let current: ShaderMode = "paused";

    const draw = (time: number) => {
      if (lost) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(location("u_resolution"), canvas.width, canvas.height);
      gl.uniform1f(location("u_time"), time);
      gl.uniform1f(location("u_dpr"), ratio);
      gl.uniform2f(location("u_pointer"), pointerAt.x, pointerAt.y);
      palette.forEach((rgb, index) => gl.uniform3f(location(`u_color${index}`), ...rgb));
      for (const [name, value] of Object.entries(live.current.uniforms ?? {})) {
        setUniform(gl, location(name), value);
      }
      for (const [name, value] of Object.entries(live.current.frameUniforms?.(performance.now()) ?? {})) {
        setUniform(gl, location(name), value);
      }
      let ready = true;
      textureUnits(live.current.textures ?? {}).forEach(([name, src], unit) => {
        const entry = image(src);
        ready &&= entry.ready;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, entry.ready ? entry.texture : null);
        gl.uniform1i(location(name), unit);
        gl.uniform2f(location(`${name}_size`), entry.width, entry.height);
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      /* Shown only while every texture it samples has loaded: a still that
         is still loading leaves the canvas clear, so the fallback under it
         shows instead of a blank fill, until onload redraws. */
      if (ready !== shown) {
        shown = ready;
        setDrawn(ready);
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = lastFrame ? (now - lastFrame) / 1000 : 0;
      lastFrame = now;
      if (live.current.pointer) {
        pointerAt.x = follow(pointerAt.x, pointerAt.tx, dt);
        pointerAt.y = follow(pointerAt.y, pointerAt.ty, dt);
      }
      draw(clock.time(now));
    };

    /* Draws once outside the loop: after a resize or a theme change while
       paused or static, so the held frame is never stale or stretched. */
    const redraw = () => {
      if (current === "running") return;
      draw(current === "static" ? live.current.startTime : clock.time(performance.now()));
    };

    const update = () => {
      const next = lost ? "fallback" : shaderMode({ supported: true, ...state, playing: live.current.playing });
      if (next === current) return;
      const now = performance.now();
      if (next === "running") {
        clock.resume(now);
        lastFrame = 0;
        frame = requestAnimationFrame(tick);
      } else {
        clock.pause(now);
        cancelAnimationFrame(frame);
      }
      current = next;
      report(next);
      if (next === "static") draw(live.current.startTime);
      /* Stopped by the caller: draw the frame it stopped on, so a value that
         landed between two frames is what stays. */
      if (next === "paused") draw(clock.time(now));
    };

    const resize = () => {
      ratio = cappedPixelRatio(window.devicePixelRatio, live.current.maxPixelRatio);
      const size = bufferSize(canvas.clientWidth, canvas.clientHeight, ratio);
      if (canvas.width === size.width && canvas.height === size.height) return;
      canvas.width = size.width;
      canvas.height = size.height;
      redraw();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    const intersection = new IntersectionObserver(
      ([entry]) => {
        state.onscreen = entry?.isIntersecting ?? false;
        update();
      },
      { rootMargin: "64px" },
    );
    intersection.observe(box);

    const onVisibility = () => {
      state.pageVisible = document.visibilityState === "visible";
      update();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const onReduced = () => {
      state.reducedMotion = reduced.matches;
      update();
    };
    reduced.addEventListener("change", onReduced);

    /* Theme: the system scheme, or data-theme / class on the root. */
    const onTheme = () => {
      palette = resolveColors(box, live.current.colors);
      redraw();
    };
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", onTheme);
    const themeObserver = new MutationObserver(onTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });

    const onMove = (event: PointerEvent) => {
      if (!live.current.pointer) return;
      const rect = box.getBoundingClientRect();
      pointerAt.tx = (event.clientX - rect.left) / rect.width;
      pointerAt.ty = 1 - (event.clientY - rect.top) / rect.height;
    };
    const onLeave = () => {
      pointerAt.tx = 0.5;
      pointerAt.ty = 0.5;
    };
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerleave", onLeave);

    /* A lost context (GPU reset, too many contexts) shows the fallback; the
       next mount builds a fresh one. */
    const onLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      shown = false;
      setDrawn(false);
      update();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    update();
    control.current = { update, redraw };

    return () => {
      disposed = true;
      control.current = null;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onReduced);
      scheme.removeEventListener("change", onTheme);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      /* Free what this effect made, but keep the context: React's strict
         mode remounts on the same canvas, and a lost context cannot be
         asked for again. */
      if (!lost) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        for (const entry of images.values()) gl.deleteTexture(entry.texture);
      }
    };
    // colorKey stands for colors: a new array with the same tokens is no change.
  }, [fragment, disabled, webgl1, colorKey, transparent]);

  useEffect(() => {
    control.current?.update();
  }, [playing]);

  // textureKey stands for textures, as colorKey does for colors.
  useEffect(() => {
    control.current?.redraw();
  }, [textureKey]);

  return (
    <Box
      ref={boxRef as never}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-mode={mode}
      className={cx("relative isolate overflow-hidden", className)}
      style={{ background: fallback ?? fallbackBackground(colors), ...style }}
    >
      {/* A canvas keeps the first context it gave out, so switching between
          WebGL1 and WebGL2 takes a fresh canvas. */}
      <canvas
        key={webgl1 ? "webgl1" : "webgl"}
        ref={canvasRef}
        className={cx(
          "absolute inset-0 -z-10 size-full transition-opacity duration-(--duration-sheet) ease-out",
          drawn && mode !== "fallback" ? "opacity-100" : "opacity-0",
        )}
      />
      {children}
    </Box>
  );
}

function buildProgram(gl: WebGLRenderingContext, vertexSource: string, fragment: string): WebGLProgram | null {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    if (import.meta.env.DEV) console.error("[Shader] compile failed:\n", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  };
  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const frag = compile(gl.FRAGMENT_SHADER, fragment);
  const program = vertex && frag ? gl.createProgram() : null;
  if (program && vertex && frag) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (frag) gl.deleteShader(frag);
  if (!program) return null;
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  if (import.meta.env.DEV) console.error("[Shader] link failed:\n", gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
  return null;
}

function setUniform(gl: WebGLRenderingContext, at: WebGLUniformLocation | null, value: UniformValue) {
  if (!at) return;
  const v = typeof value === "number" ? [value] : value;
  switch (uniformKind(value)) {
    case "1f":
      return gl.uniform1f(at, v[0] ?? 0);
    case "2f":
      return gl.uniform2f(at, v[0] ?? 0, v[1] ?? 0);
    case "3f":
      return gl.uniform3f(at, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
    case "4f":
      return gl.uniform4f(at, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  }
}

/* Resolves colour tokens to sRGB the way the page sees them inside `box`,
   so light-dark() and any data-theme above it apply: a probe takes each
   colour, and a one-pixel canvas converts whatever space it is in. */
let pixel: CanvasRenderingContext2D | null = null;

function resolveColors(box: HTMLElement, names: readonly string[]): Array<[number, number, number]> {
  if (names.length === 0) return [];
  pixel ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const probe = document.createElement("span");
  probe.style.display = "none";
  box.append(probe);
  const out = names.map((name): [number, number, number] => {
    probe.style.color = `var(${name})`;
    const color = getComputedStyle(probe).color;
    if (!pixel) return [0.5, 0.5, 0.5];
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = color;
    pixel.fillRect(0, 0, 1, 1);
    return toUnitRgb(pixel.getImageData(0, 0, 1, 1).data);
  });
  probe.remove();
  return out;
}
