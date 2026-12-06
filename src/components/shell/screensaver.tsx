import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { found } from "@/lib/eggs";
import { blocksScroll, idleFor, isIdle, isSleepKey, showsOnReturn, swallowsClick, swallowsKeyUp, wakes } from "@/lib/screensaver";
import { onTv } from "@/lib/embedded";

/* `?idle=5` on any page shortens the wait to five seconds, to see it.
   Read at each check, so the wait follows the page the reader is on. */
function idleAfter(): number {
  const seconds = Number(new URLSearchParams(window.location.search).get("idle"));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : idleFor(window.location.pathname);
}

/* An Easter egg on every page: leave the site alone for half a minute
   (two on a post), press Z, or come back to its tab after a while, and the
   screen turns into an old CRT set playing a DVD player's idle logo
   (crt.tsx): the site's card drifts and bounces off the edges, a new
   colour at each, while it waits for the day it lands exactly in a
   corner. The pointer can roam over it (the logo slows down under it);
   only a click, a tap or a key wakes the page, and the page does not
   scroll while it sleeps. Reduced motion leaves it out: it is
   nothing but motion. It costs nothing until it shows: one timer, and
   input listeners that only note the time. */
export function Screensaver() {
  const [active, setActive] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (onTv()) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let lastInput = performance.now();
    let hiddenAt = Number.NaN;
    let timer = 0;
    let on = false;
    let shownAt = 0;
    let wokeAt = Number.NEGATIVE_INFINITY;
    /* The key that woke it, until it is released. */
    let wakeKey: string | null = null;
    const pointer = { x: Number.NaN, y: Number.NaN };

    /* Not over the credits or the arcade: those are a show of their own. */
    const busy = () => {
      const root = document.documentElement.dataset;
      return root.credits !== undefined || root.arcade !== undefined;
    };
    const show = () => {
      if (on || reduced.matches || document.hidden || busy()) return;
      on = true;
      shownAt = performance.now();
      document.documentElement.dataset.saver = "";
      found("screensaver");
      setLeaving(false);
      setActive(true);
    };
    const wake = () => {
      on = false;
      wokeAt = performance.now();
      lastInput = wokeAt;
      delete document.documentElement.dataset.saver;
      setLeaving(true);
      arm();
    };
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(check, Math.max(idleAfter() - (performance.now() - lastInput), 250));
    };
    const check = () => {
      if (on) return;
      if (isIdle(lastInput, performance.now(), idleAfter()) && !busy()) show();
      else arm();
    };

    const onInput = (event: Event) => {
      const now = performance.now();
      const key = event instanceof KeyboardEvent ? event.key : undefined;
      if (swallowsKeyUp(wakeKey, event.type, key)) {
        wakeKey = null;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.type === "keyup") return;
      /* Holding the waking key down does not type into the page. */
      if (!on && wakeKey !== null && event instanceof KeyboardEvent && event.repeat && key === wakeKey) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.type === "click") {
        if (on || swallowsClick(now - wokeAt)) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      if (on) {
        /* Asleep: the page under it neither scrolls nor takes keys, and
           only a press wakes it (not in its first moment, so the move that
           happened to land as it appeared does not end it at once). */
        if (blocksScroll(event.type, key) || event.type === "keydown") {
          event.preventDefault();
          if (event.type === "keydown") event.stopPropagation();
        }
        if (wakes(event.type, key) && now - shownAt > 400) {
          event.preventDefault();
          event.stopPropagation();
          wakeKey = event.type === "keydown" ? (key ?? null) : null;
          wake();
        }
        return;
      }
      /* Awake, Z puts it to sleep at once. */
      if (event.type === "keydown" && event instanceof KeyboardEvent) {
        const target = event.target;
        const inField =
          target instanceof HTMLElement &&
          (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
        if (!event.repeat && isSleepKey(event.key, event.metaKey || event.ctrlKey || event.altKey, inField)) {
          event.preventDefault();
          show();
          return;
        }
      }
      /* Awake: anything counts as being here. Browsers send a pointermove
         when the page changes under a still pointer; only a real move counts. */
      if (event instanceof PointerEvent && event.type === "pointermove") {
        const moved = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        if (!(moved > 3)) return;
      }
      lastInput = now;
      arm();
    };
    /* Back in a tab that sat in the background a while: the screen fell
       asleep while you were away. */
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = performance.now();
        return;
      }
      if (showsOnReturn(performance.now() - hiddenAt)) show();
      else check();
    };

    const types = ["pointermove", "pointerdown", "touchstart", "touchmove", "keydown", "keyup", "wheel", "scroll", "click"];
    for (const type of types) window.addEventListener(type, onInput, { passive: false, capture: true });
    document.addEventListener("visibilitychange", onVisibility);
    arm();
    return () => {
      window.clearTimeout(timer);
      for (const type of types) window.removeEventListener(type, onInput, { capture: true });
      document.removeEventListener("visibilitychange", onVisibility);
      delete document.documentElement.dataset.saver;
    };
  }, []);

  if (!active) return null;
  return createPortal(
    <Saver
      leaving={leaving}
      onGone={() => {
        setActive(false);
        setLeaving(false);
      }}
    />,
    document.body,
  );
}

/* The picture itself loads only when the screen first falls asleep. If its
   chunk fails, the page just dims. */
const Crt = lazy(() => import("./crt").catch(() => ({ default: () => null })));

function Saver({ leaving, onGone }: { leaving: boolean; onGone: () => void }) {
  /* The set switches off by itself and says when it is gone; should its
     picture never have loaded, the page still wakes. */
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(onGone, 900);
    return () => window.clearTimeout(timer);
  }, [leaving, onGone]);
  return (
    <div aria-hidden className="screensaver">
      <Suspense fallback={null}>
        <Crt leaving={leaving} onGone={onGone} />
      </Suspense>
    </div>
  );
}
