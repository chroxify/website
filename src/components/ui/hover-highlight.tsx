import { type ReactNode, useEffect, useRef } from "react";
import { cx } from "@/lib/cx";
import { type Box, boxWithin, glideMs, pressScale } from "@/lib/highlight";
import { isScroll, PRESS_DELAY_MS, type Point, releaseDelay } from "@/lib/touch";

/* A list with one shared hover surface, after Shinsa's HoverHighlight.
   Items draw no hover fill of their own: they carry `data-highlight-item`,
   and one surface behind them slides to the item under the pointer, or to
   the one keyboard focus lands on. It holds on the last item while the
   pointer crosses a gap, so it glides from row to row, and fades out when
   the pointer leaves the list. A press draws it in by the same 1px × 0.5px
   a button's fill gives, in the frame of the press.

   The item under it gets `data-highlighted`, so its text and arrow can
   react with `group-data-highlighted:`; mark items `group`. The slide is
   translate, width and height on one absolutely placed element, so rows
   of different heights each get true corners, and it takes each item's
   own radius, so it can glide from a soft row into a pill link. Under reduced motion the
   global rule takes the slide down to nothing and it simply moves.

   A finger has no hover: on a touch screen the surface is a press state
   instead. It lands under the finger, already drawn in, once the finger
   has rested PRESS_DELAY_MS (so a scroll never flashes a row), stays at
   least PRESS_MIN_MS after the lift (so the quickest tap is seen), then
   fades. A finger that travels past the tap slop is scrolling: the press
   lets go at once. */
export function HoverHighlight({
  children,
  className,
  surfaceClassName,
}: {
  children: ReactNode;
  className?: string;
  surfaceClassName?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const surface = surfaceRef.current;
    if (!root || !surface) return;

    let current: HTMLElement | null = null;
    let shown = false;
    let last: Box | null = null;
    let pointerInside = false;
    let pointer: { x: number; y: number } | null = null;

    const itemFrom = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>("[data-highlight-item]") : null;

    /* Moves the surface onto an item. The first placement after it was
       hidden lands in place and only fades in, so it never flies in from
       the last row it left. */
    const place = (item: HTMLElement, instant = false, pressIn = false) => {
      if (item !== current) {
        if (current) resize.unobserve(current);
        current?.removeAttribute("data-highlighted");
        item.setAttribute("data-highlighted", "");
        current = item;
        resize.observe(item);
      }
      const box = boxWithin(item.getBoundingClientRect(), root.getBoundingClientRect());
      const jump = instant || !shown;
      /* A first placement lands in place but still fades in, so the
         surface eases into view instead of popping. */
      if (pressIn) surface.style.transition = "none";
      else if (jump) surface.style.transition = "opacity var(--duration-move) var(--ease-out)";
      else surface.style.setProperty("--glide", `${glideMs(last, box)}ms`);
      last = box;
      surface.style.width = `${box.width}px`;
      surface.style.height = `${box.height}px`;
      /* Placed with `translate`, not `transform`: the press `scale` then
         draws in around the surface's own centre. Under `transform` the
         scale ran around the list's corner and the pressed pill slid left. */
      surface.style.translate = `${box.x}px ${box.y}px`;
      /* Each item sets its own corners (a row is soft, a link is a pill),
         and the surface eases between them as it moves. */
      surface.style.borderRadius = getComputedStyle(item).borderRadius;
      // A press lands drawn, in the frame the finger does: no fade in.
      if (pressIn) surface.style.opacity = "1";
      if (jump || pressIn) {
        void surface.offsetWidth;
        surface.style.transition = "";
      }
      surface.style.opacity = "1";
      shown = true;
    };

    const hide = () => {
      if (current) resize.unobserve(current);
      current?.removeAttribute("data-highlighted");
      current = null;
      shown = false;
      surface.style.opacity = "0";
    };

    const onOver = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerInside = true;
      pointer = { x: event.clientX, y: event.clientY };
      const item = itemFrom(event.target);
      if (item && root.contains(item)) place(item);
    };
    const onLeave = (event?: Event) => {
      if (event instanceof PointerEvent && event.pointerType === "touch") return;
      pointerInside = false;
      if (!root.contains(document.activeElement) || !document.activeElement?.matches(":focus-visible")) hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches(":focus-visible")) return;
      const item = itemFrom(target);
      if (item) place(item);
    };
    const onFocusOut = (event: FocusEvent) => {
      if (pointerInside) return;
      if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
      hide();
    };

    const release = () => {
      surface.style.removeProperty("scale");
      document.removeEventListener("pointerup", release, true);
      document.removeEventListener("pointercancel", release, true);
    };
    /* The press a finger draws (see above). */
    let touch: { id: number; from: Point; item: HTMLElement; shownAt: number | null; timer: number } | null = null;
    let letGo = 0;
    const pressIn = (item: HTMLElement) => {
      window.clearTimeout(letGo);
      place(item, true, true);
      surface.style.scale = pressScale({ width: surface.offsetWidth, height: surface.offsetHeight });
    };
    const letGoNow = () => {
      surface.style.removeProperty("scale");
      hide();
    };
    const stopTouch = () => {
      if (!touch) return null;
      const ended = touch;
      touch = null;
      window.clearTimeout(ended.timer);
      document.removeEventListener("pointermove", onTouchMove, true);
      document.removeEventListener("pointerup", onTouchUp, true);
      document.removeEventListener("pointercancel", onTouchCancel, true);
      window.removeEventListener("scroll", onTouchCancel);
      return ended;
    };
    function onTouchMove(event: PointerEvent) {
      if (!touch || event.pointerId !== touch.id) return;
      if (isScroll(touch.from, { x: event.clientX, y: event.clientY })) onTouchCancel();
    }
    function onTouchUp(event: PointerEvent) {
      if (!touch || event.pointerId !== touch.id) return;
      const ended = stopTouch();
      if (!ended) return;
      const wait = releaseDelay(ended.shownAt, performance.now());
      if (ended.shownAt === null) pressIn(ended.item);
      letGo = window.setTimeout(letGoNow, wait);
    }
    function onTouchCancel() {
      if (stopTouch()) letGoNow();
    }
    const onTouchDown = (event: PointerEvent) => {
      const item = itemFrom(event.target);
      if (!item || !event.isPrimary) return;
      stopTouch();
      const pressed = {
        id: event.pointerId,
        from: { x: event.clientX, y: event.clientY },
        item,
        shownAt: null as number | null,
        timer: 0,
      };
      pressed.timer = window.setTimeout(() => {
        if (touch !== pressed) return;
        pressIn(item);
        pressed.shownAt = performance.now();
      }, PRESS_DELAY_MS);
      touch = pressed;
      document.addEventListener("pointermove", onTouchMove, true);
      document.addEventListener("pointerup", onTouchUp, true);
      document.addEventListener("pointercancel", onTouchCancel, true);
      window.addEventListener("scroll", onTouchCancel, { passive: true });
    };

    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        onTouchDown(event);
        return;
      }
      const item = itemFrom(event.target);
      if (!item || item !== current) return;
      surface.style.scale = pressScale({ width: surface.offsetWidth, height: surface.offsetHeight });
      document.addEventListener("pointerup", release, true);
      document.addEventListener("pointercancel", release, true);
    };

    /* Where the surface sits now, against where its item is: an item that
       changes its own size or place while the surface is on its way (a
       row's arrow opening, a line rewrapping) would otherwise leave it
       resting between two rows. */
    const offTarget = () => {
      if (!current) return false;
      const box = boxWithin(current.getBoundingClientRect(), root.getBoundingClientRect());
      const [x = "0", y = "0"] = surface.style.translate.split(" ");
      return (
        Math.abs(Number.parseFloat(x) - box.x) > 0.5 ||
        Math.abs(Number.parseFloat(y) - box.y) > 0.5 ||
        Math.abs(Number.parseFloat(surface.style.width) - box.width) > 0.5 ||
        Math.abs(Number.parseFloat(surface.style.height) - box.height) > 0.5
      );
    };
    const settle = (event: TransitionEvent) => {
      if (event.target !== surface || !shown || !current) return;
      if (!current.isConnected) hide();
      else if (offTarget()) place(current);
    };
    surface.addEventListener("transitionend", settle);

    /* Items that move under a still pointer (the contact links trading
       places) send `highlight-sync` once they have landed: the surface
       lands on whatever item is under the pointer now, in place, instead
       of where it was measured mid-move. */
    const onMove = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
    };
    const onSync = () => {
      const under = pointerInside && pointer ? itemFrom(document.elementFromPoint(pointer.x, pointer.y)) : null;
      if (under && root.contains(under)) place(under, true);
      else if (current?.isConnected) place(current, true);
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("highlight-sync", onSync);

    /* A resize (a font loading, the column changing, a list opening, the
       item under the surface growing) moves rows under a resting surface:
       follow at once. */
    /* Observing an item reports its size at once; only a later change
       counts, or each new item would cut the glide to it short. */
    const sizes = new WeakMap<Element, string>();
    const resize = new ResizeObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        const size = `${entry.contentRect.width}x${entry.contentRect.height}`;
        const before = sizes.get(entry.target);
        sizes.set(entry.target, size);
        if (before !== undefined && before !== size) changed = true;
      }
      if (!changed) return;
      if (current?.isConnected) place(current, true);
      else if (current) hide();
    });
    resize.observe(root);
    /* A pointer that leaves the window without crossing the list's edge
       (switching apps, a fast flick off the page) still lets go of it. */
    const onWindowOut = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (event.relatedTarget === null) onLeave();
    };
    document.addEventListener("pointerout", onWindowOut);
    window.addEventListener("blur", onLeave);

    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    return () => {
      resize.disconnect();
      surface.removeEventListener("transitionend", settle);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("highlight-sync", onSync);
      document.removeEventListener("pointerout", onWindowOut);
      window.removeEventListener("blur", onLeave);
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      release();
      stopTouch();
      window.clearTimeout(letGo);
      current?.removeAttribute("data-highlighted");
    };
  }, []);

  return (
    <div ref={rootRef} className={cx("relative isolate", className)}>
      <div ref={surfaceRef} aria-hidden className={cx("highlight-surface", surfaceClassName)} />
      {children}
    </div>
  );
}
