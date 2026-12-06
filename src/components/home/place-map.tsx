import { type ReactNode, useEffect, useRef } from "react";
import berlinUrl from "@/assets/map/berlin.png";
import landUrl from "@/assets/map/land.png";
import { Shader } from "@/components/shader";
import { BERLIN_LONLAT, pretzelImage, WORLD_MAP } from "@/components/shader/world-map";
import { found } from "@/lib/eggs";
import {
  BERLIN_SCALE,
  type Camera,
  CLOSE,
  DOUBLE_TAP_ZOOM,
  flight,
  GLIDE_MS,
  glide,
  pan,
  pinch,
  pretzelShare,
  WORLD_CENTRE,
  zoomAt,
} from "@/lib/place";
import { isDoubleTap, isScroll, type Tap } from "@/lib/touch";

const WORLD: Camera = { centre: [WORLD_CENTRE[0], WORLD_CENTRE[1]], scale: 1 };

/* A place card's map, in its own chunk: the card loads it on the first
   hover or focus, so the page's first load carries no WebGL. It runs only
   while the card is open and holds its last frame when it closes.

   Each time the card opens the globe spins twice and leans in toward
   `focus` (lib/place.ts, `flight`), staying a globe; `focus` null keeps
   the whole globe in view, for the footer's card. Then it is the
   reader's: drag to turn it, pinch or scroll to zoom toward the pointer.
   On a phone one finger turns it, two pinch it about their midpoint and
   move it with them, and a double tap glides in toward the tap; the
   surface's `touch-action: none` keeps the page still underneath.
   Zoomed far in, the dots resolve into Berlin itself at true scale: its
   water, parks and main roads (world-map.ts, u_city). `pin2` marks the
   visitor. `pretzels` is how many times the pretzel was
   clicked: the map turns into pretzels a little more each time. */
export default function PlaceMap({
  open,
  openedAt,
  focus = BERLIN_LONLAT,
  frame,
  pin2,
  pretzels = 0,
}: {
  open: boolean;
  openedAt: number;
  focus?: readonly [number, number] | null;
  /* Where the flight ends instead of `focus`: the footer frames the
     reader and Berlin together. */
  frame?: Camera;
  pin2?: readonly [number, number];
  pretzels?: number;
}): ReactNode {
  const reduced = useRef(
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const box = useRef<HTMLSpanElement>(null);
  /* Set once the reader moves the map; the flight then lets go of it. */
  const manual = useRef<Camera | null>(null);
  const camera = useRef<Camera>(WORLD);
  /* A double tap's short zoom, while it runs. */
  const gliding = useRef<{ from: Camera; to: Camera; start: number } | null>(null);
  /* The pretzels grow in toward their share rather than jump. */
  const shown = useRef(0);
  const last = useRef(0);
  const target = pretzelShare(pretzels);
  const pretzel = pretzels > 0 ? pretzelImage() : null;
  const to: Camera = frame ?? (focus ? { centre: [focus[0], focus[1]], scale: CLOSE } : WORLD);

  /* A new opening flies in again from the world. */
  useEffect(() => {
    manual.current = null;
  }, [openedAt]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const take = (next: Camera) => {
      gliding.current = null;
      manual.current = next;
      camera.current = next;
      /* An egg: zoom in until Berlin fills the card. */
      if (next.scale >= BERLIN_SCALE) found("zoom");
    };
    const centreOffset = (event: { clientX: number; clientY: number }) => {
      const rect = el.getBoundingClientRect();
      return {
        x: event.clientX - rect.left - rect.width / 2,
        y: event.clientY - rect.top - rect.height / 2,
        width: rect.width,
        height: rect.height,
      };
    };
    /* A scroll wheel zooms; pinching a trackpad arrives as a wheel with
       ctrlKey, in finer steps. A sideways swipe turns the globe. */
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const { x, y, width, height } = centreOffset(event);
      const pinch = event.ctrlKey || event.metaKey;
      const rate = pinch ? 0.01 : event.deltaMode === 1 ? 0.05 : 0.0025;
      let next = zoomAt(camera.current, Math.exp(-event.deltaY * rate), x, y, width, height);
      if (!pinch && event.deltaX !== 0) next = pan(next, -event.deltaX, 0, width, height);
      take(next);
    };
    /* Dragging, with one pointer; two touches pinch. */
    const pointers = new Map<number, { x: number; y: number }>();
    /* Where the only finger went down, to tell a tap from a drag. */
    let down: { id: number; x: number; y: number } | null = null;
    let lastTap: Tap | null = null;
    const onDown = (event: PointerEvent) => {
      if ((event.target as Element).closest?.("[data-no-drag]")) return;
      el.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      down = pointers.size === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
      el.dataset.dragging = "";
    };
    const onMove = (event: PointerEvent) => {
      const before = pointers.get(event.pointerId);
      if (!before) return;
      const after = { x: event.clientX, y: event.clientY };
      const { width, height } = centreOffset(event);
      if (pointers.size === 2) {
        const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
        if (!other) return;
        const near = (point: { x: number; y: number }) => {
          const { x, y } = centreOffset({ clientX: point.x, clientY: point.y });
          return { x, y };
        };
        take(pinch(camera.current, [near(before), near(other)], [near(after), near(other)], width, height));
      } else {
        take(pan(camera.current, after.x - before.x, after.y - before.y, width, height));
      }
      pointers.set(event.pointerId, after);
    };
    const onUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 0) delete el.dataset.dragging;
      /* Two quick taps on a phone zoom in toward them. A mouse keeps its
         double click for selecting, as on desktop today. */
      const start = down;
      down = null;
      if (event.pointerType === "mouse" || event.type !== "pointerup" || !start || start.id !== event.pointerId) return;
      if (isScroll(start, { x: event.clientX, y: event.clientY })) return;
      const tap = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      if (!isDoubleTap(lastTap, tap)) {
        lastTap = tap;
        return;
      }
      lastTap = null;
      const { x, y, width, height } = centreOffset(event);
      const from = camera.current;
      const to = zoomAt(from, DOUBLE_TAP_ZOOM, x, y, width, height);
      take(to);
      gliding.current = { from, to, start: performance.now() };
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return (
    <span ref={box} className="place-map-surface block size-full">
      <Shader
        fragment={WORLD_MAP}
        colors={["--bg-2", "--fg-2", "--bg-4", "--primary-4"]}
        uniforms={{
          u_pin: BERLIN_LONLAT,
          u_pin2: pin2 ?? [0, 0],
          u_has_pin2: pin2 ? 1 : 0,
        }}
        frameUniforms={(now) => {
          const glideNow = gliding.current;
          if (glideNow && now - glideNow.start >= GLIDE_MS) gliding.current = null;
          const view = glideNow
            ? glide(glideNow.from, glideNow.to, glideNow.start, now, reduced.current)
            : (manual.current ?? flight(WORLD, to, openedAt, now, reduced.current));
          camera.current = view;
          const dt = Math.min(0.1, Math.max(0, (now - last.current) / 1000));
          last.current = now;
          shown.current = reduced.current ? target : shown.current + (target - shown.current) * Math.min(1, dt * 4);
          return { u_centre: view.centre, u_scale: view.scale, u_pretzel: shown.current };
        }}
        textures={{ u_land: landUrl, u_city: berlinUrl, u_pretzel_img: pretzel }}
        playing={open}
        maxPixelRatio={2}
        fallback="var(--bg-2)"
        as="span"
        className="block size-full"
      />
    </span>
  );
}
