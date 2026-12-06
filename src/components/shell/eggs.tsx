import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ALL_EVENT,
  allFound,
  EGGS,
  type EggId,
  eggsFor,
  isShake,
  type ShakeSample,
  FOUND_EVENT,
  GOODNIGHT,
  found,
  hintFor,
  KONAMI,
  konamiStep,
  LEAVE_EVENT,
  OPEN_EVENT,
  type PanelMode,
  openEggs,
  rollCredits,
  sortEggs,
  touchKonamiStep,
  typed,
  useFoundEggs,
  useTouchDevice,
} from "@/lib/eggs";
import { Shader } from "@/components/shader/shader";
import { CRT } from "@/components/shader/crt";
import { arcadeLayout, BEZEL, DECK, fullScreen, MARQUEE } from "@/lib/arcade";
import { type Blueprint, blueprintBoxes, type Rect, type Sides } from "@/lib/blueprint";
import { onTv } from "@/lib/embedded";
import { wave } from "@/lib/photo";
import { isTap, type Point, swipeDirection } from "@/lib/touch";

/* The eggs that live on every page, and the two pieces that tell people
   about eggs: a toast when one is found, and the list of all of them.
   Everything here waits for input; nothing runs until something happens. */
export function Eggs() {
  const [panel, setPanel] = useState<PanelMode | null>(null);
  const [lights, setLights] = useState(false);
  const [arcade, setArcade] = useState(false);
  const [grid, setGrid] = useState(false);
  const [scribble, setScribble] = useState<Stroke[]>([]);
  const [credits, setCredits] = useState(0);

  useEffect(() => {
    const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    let buffer = "";
    let konami = 0;

    /* The code is done, typed or swiped. */
    const konamiDone = () => {
      /* Typed with focus on the cabinet's screen (the site in an iframe),
         the code leaves the arcade around it instead of opening another
         cabinet inside. The screen is same-origin, so it reaches the top
         window directly. */
      if (onTv()) {
        try {
          window.top?.dispatchEvent(new Event(ARCADE_LEAVE));
        } catch {
          /* Framed by another origin: nothing to leave. */
        }
        return;
      }
      found("konami");
      /* The code again leaves the arcade the way it came: the cabinet
         runs its own exit (Arcade). */
      if (document.documentElement.dataset.arcade !== undefined) window.dispatchEvent(new Event(ARCADE_LEAVE));
      else setArcade(true);
    };

    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      konami = konamiStep(konami, event.key);
      if (konami === KONAMI.length) {
        konami = 0;
        konamiDone();
      }

      const next = typed(buffer, event.key, ["hello", "eggs", "grid", ...GOODNIGHT]);
      buffer = next.buffer;
      if (next.word === "hello") {
        found("hello");
        wave();
      } else if (next.word === "eggs") {
        setPanel("pinned");
      } else if (next.word === "grid") {
        found("grid");
        setGrid((on) => !on);
      } else if (next.word && GOODNIGHT.includes(next.word)) {
        found("lights");
        setLights((on) => !on);
      }
    };

    /* Copying words from the page. */
    const onCopy = () => {
      if (document.getSelection()?.toString().trim()) found("copy");
    };
    /* Printing: the paper gets a line of its own (global.css, Print). */
    const onPrint = () => found("print");
    /* Offline: the page loses its colour until the connection is back. */
    const root = document.documentElement;
    const onOffline = () => {
      root.dataset.offline = "";
      found("offline");
    };
    const onOnline = () => delete root.dataset.offline;
    /* Away in another tab, the title calls you back; coming back finds it. */
    let awayAt = Number.NaN;
    let title = "";
    const onVisibility = () => {
      if (document.hidden) {
        awayAt = performance.now();
        title = document.title;
        document.title = "Come back soon!";
        return;
      }
      if (document.title === "Come back soon!") document.title = title;
      if (performance.now() - awayAt > 1500) found("away");
    };

    /* Every egg found: the credits roll, a moment after the last toast. */
    let creditsTimer = 0;
    const onAll = () => {
      window.clearTimeout(creditsTimer);
      window.clearTimeout(clearTimer);
      creditsTimer = window.setTimeout(() => setCredits((count) => count + 1), 1400);
    };

    /* Selecting my name: the highlight becomes a marker stroke over the
       letters actually selected. One stroke lies under each line of a
       name for as long as anything in it is selected; changing the
       selection only moves its clipped edges (a transition in global.css),
       so it draws on and wipes back the way a marker would, without ever
       redrawing what is already there. Clearing it wipes it away. */
    let clearTimer = 0;
    const onSelection = () => {
      const selection = document.getSelection();
      const names = [...document.querySelectorAll(".identity-name, .header-name-text")];
      const strokes: Stroke[] = [];
      if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const picked = [...range.getClientRects()].filter((rect) => rect.width >= 1);
        names.forEach((name, nameIndex) => {
          if (!selection.containsNode(name, true)) return;
          [...name.getClientRects()].forEach((line, lineIndex) => {
            let left = Number.POSITIVE_INFINITY;
            let right = Number.NEGATIVE_INFINITY;
            for (const rect of picked) {
              const middle = rect.top + rect.height / 2;
              if (middle < line.top || middle > line.bottom) continue;
              left = Math.min(left, Math.max(rect.left, line.left));
              right = Math.max(right, Math.min(rect.right, line.right));
            }
            if (right - left < 1) return;
            strokes.push({
              key: `${nameIndex}-${lineIndex}`,
              x: line.left,
              y: line.top,
              width: line.width,
              height: line.height,
              from: left - line.left,
              to: line.right - right,
            });
          });
        });
      }
      window.clearTimeout(clearTimer);
      if (strokes.length > 0) {
        if (!("scribble" in root.dataset)) found("scribble");
        root.dataset.scribble = "";
        setScribble(strokes);
        return;
      }
      delete root.dataset.scribble;
      setScribble((current) => current.map((stroke) => ({ ...stroke, leaving: true })));
      clearTimer = window.setTimeout(() => setScribble((current) => (current.every((stroke) => stroke.leaving) ? [] : current)), 360);
    };
    const onScrollSelection = () => {
      if ("scribble" in document.documentElement.dataset) onSelection();
    };

    const onOpen = (event: Event) => {
      const mode = (event as CustomEvent<PanelMode | null>).detail ?? "pinned";
      setPanel((current) => (mode === "hover" && current === "pinned" ? current : mode));
    };

    /* Shaking the pointer, anywhere on the page, makes every project and
       job icon on screen dizzy: they all spin together, in step. It counts
       by time and distance (isShake), never by which element is under the
       pointer: a real shake swings well past the 640px column, and an
       earlier version that only listened inside the project list lost
       count every time it did. */
    let samples: ShakeSample[] = [];
    let dizzyUntil = 0;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      shake(event.timeStamp, event.clientX);
    };
    /* A finger shakes too: wiggled left and right across the glass. It is
       read from touch moves, which keep coming while the page pans (the
       browser takes pointer events back the moment it starts to scroll),
       and a finger's legs are a little shorter than a mouse's. */
    const shake = (t: number, x: number, travel?: number) => {
      samples.push({ t, x });
      if (samples.length > 240) samples = samples.slice(-120);
      if (t < dizzyUntil || !isShake(samples, travel ? { travel } : undefined)) return;
      samples = [];
      dizzyUntil = t + 1400;
      found("spin");
      if (reduced()) return;
      const marks = [...document.querySelectorAll<HTMLElement>("main .mark")].filter((mark) => {
        const box = mark.getBoundingClientRect();
        return box.bottom > 0 && box.top < window.innerHeight && box.width > 0;
      });
      for (const mark of marks) mark.setAttribute("data-spin", "");
      window.setTimeout(() => {
        for (const mark of marks) mark.removeAttribute("data-spin");
      }, 1000);
    };

    /* One finger on the glass: its swipes and taps feed the Konami code
       (touchKonamiStep), and its wiggles the shake. Listened to passively,
       so reading and scrolling never wait on any of it. */
    let touchStart: (Point & { t: number }) | null = null;
    let lastGesture = Number.NEGATIVE_INFINITY;
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      /* A touch on something that takes the finger for itself (the globe
         dragging, a demo's slider) is that thing's gesture, not ours. */
      const own = event.target instanceof Element && event.target.closest(".place-map-surface, [data-own-touch]");
      if (event.touches.length !== 1 || !touch || own) {
        touchStart = null;
        return;
      }
      touchStart = { x: touch.clientX, y: touch.clientY, t: event.timeStamp };
      samples = [];
    };
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      /* A peeking still holds the finger (pointer-preview.tsx). */
      if (!touchStart || event.defaultPrevented) return;
      if (event.touches.length === 1 && touch) shake(event.timeStamp, touch.clientX, 20);
    };
    const onTouchEnd = (event: TouchEvent) => {
      const start = touchStart;
      const touch = event.changedTouches[0];
      touchStart = null;
      if (!start || !touch || event.touches.length > 0 || event.defaultPrevented) return;
      const end = { x: touch.clientX, y: touch.clientY };
      const ms = event.timeStamp - start.t;
      const gesture = isTap(start, end, ms) ? "tap" : swipeDirection(start, end, ms);
      if (!gesture) return;
      konami = touchKonamiStep(konami, gesture, event.timeStamp - lastGesture);
      lastGesture = event.timeStamp;
      if (konami === KONAMI.length) {
        konami = 0;
        konamiDone();
      }
    };

    /* A hello for whoever opens the console, and a way in. */
    const w = window as Window & { eggs?: () => string };
    w.eggs = () => {
      found("console");
      openEggs();
      return "Have fun.";
    };
    console.log(
      "%cHi, you found the console.%c\nThere are %d Easter eggs on this site. Call eggs() to see which you have found.",
      "font-weight:600",
      "",
      EGGS.length,
    );

    window.addEventListener("keydown", onKey);
    document.addEventListener("copy", onCopy);
    window.addEventListener("beforeprint", onPrint);
    window.addEventListener("offline", onOffline);
    /* `?offline` tries the offline look without pulling the plug. */
    if (new URLSearchParams(window.location.search).has("offline")) onOffline();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(ALL_EVENT, onAll);
    /* `?credits` rolls the "every egg found" credits without finding them
       (for checking it); it counts nothing as found. */
    if (new URLSearchParams(window.location.search).has("credits")) rollCredits();
    document.addEventListener("selectionchange", onSelection);
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScrollSelection, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("scroll", onScrollSelection);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("copy", onCopy);
      window.removeEventListener("beforeprint", onPrint);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      delete root.dataset.offline;
      window.removeEventListener(ALL_EVENT, onAll);
      window.clearTimeout(creditsTimer);
      document.removeEventListener("selectionchange", onSelection);
      window.removeEventListener(OPEN_EVENT, onOpen);
      delete w.eggs;
    };
  }, []);

  return (
    <>
      <EggToast />
      {scribble.length > 0
        ? createPortal(
            <span aria-hidden className="scribble">
              {scribble.map((stroke) => (
                <span
                  key={stroke.key}
                  className="scribble-stroke"
                  data-leaving={stroke.leaving || undefined}
                  style={
                    {
                      left: stroke.x,
                      top: stroke.y,
                      width: stroke.width,
                      height: stroke.height,
                      "--from": `${stroke.from}px`,
                      "--to": `${stroke.to}px`,
                    } as CSSProperties
                  }
                />
              ))}
            </span>,
            document.body,
          )
        : null}
      {panel ? createPortal(<EggsPanel mode={panel} onClose={() => setPanel(null)} />, document.body) : null}
      {grid ? createPortal(<GridOverlay onClose={() => setGrid(false)} />, document.body) : null}
      {lights ? createPortal(<LightsOut onClose={() => setLights(false)} />, document.body) : null}
      {arcade ? createPortal(<Arcade onClose={() => setArcade(false)} />, document.body) : null}
      {credits > 0 ? createPortal(<Credits key={credits} onClose={() => setCredits(0)} />, document.body) : null}
    </>
  );
}

/* The marker under one line of a name, in viewport pixels: the line's
   box, and how far in from its left and right edges the selection
   reaches. `leaving` while it wipes away. */
type Stroke = { key: string; x: number; y: number; width: number; height: number; from: number; to: number; leaving?: boolean };

/* "Found an egg": a small pill at the bottom of the screen for a few
   seconds, with how many of all there are. A click opens the list. */
function EggToast() {
  const [toast, setToast] = useState<{ id: EggId; key: number } | null>(null);
  const eggs = useFoundEggs();
  const here = eggsFor(useTouchDevice());
  const count = here.filter((egg) => eggs.includes(egg.id)).length;
  const timer = useRef(0);

  useEffect(() => {
    const onFound = (event: Event) => {
      const id = (event as CustomEvent<EggId>).detail;
      setToast({ id, key: performance.now() });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setToast(null), 3600);
    };
    window.addEventListener(FOUND_EVENT, onFound);
    return () => {
      window.removeEventListener(FOUND_EVENT, onFound);
      window.clearTimeout(timer.current);
    };
  }, []);

  if (!toast) return null;
  const egg = EGGS.find((candidate) => candidate.id === toast.id);
  return createPortal(
    <button
      key={toast.key}
      type="button"
      className="egg-toast"
      onClick={() => {
        setToast(null);
        openEggs();
      }}
    >
      <span className="egg-dot" />
      <span className="text-fg-4">Found an egg: {egg?.name}</span>
      <span className="text-fg-2 tabular-nums">
        {count}/{here.length}
      </span>
      <span role="status" className="sr-only">
        Found an Easter egg: {egg?.name}. {count} of {here.length}.
      </span>
    </button>,
    document.body,
  );
}

/* Every egg, as a small popover over the footer's egg counter when it is
   on screen, else in the bottom right corner, flush with the counter's
   right edge. It rises in like a bio link's card each time it opens and
   sinks away the same way. Opened by resting on the counter ("hover"), it
   closes once the pointer leaves both; clicked or typed for ("pinned"), a
   click outside or Esc closes it. Found eggs by name, the rest as a hint. */
function EggsPanel({ mode, onClose }: { mode: PanelMode; onClose: () => void }) {
  const eggs = useFoundEggs();
  const touch = useTouchDevice();
  const here = eggsFor(touch);
  const count = here.filter((egg) => eggs.includes(egg.id)).length;
  const done = allFound(eggs, touch);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [place, setPlace] = useState<CSSProperties>({ right: 16, bottom: 16 });
  const [leaving, setLeaving] = useState(false);
  const closeTimer = useRef(0);
  const leave = () => setLeaving(true);

  useLayoutEffect(() => {
    /* clientWidth, not innerWidth: a fixed box's right is measured from the
       viewport's inner edge, inside the scrollbar's reserved gutter. */
    const anchor = document.querySelector("[data-egg-anchor]");
    const box = anchor?.getBoundingClientRect();
    if (box && box.top < window.innerHeight && box.bottom > 0) {
      setPlace({
        right: Math.max(12, document.documentElement.clientWidth - box.right),
        bottom: window.innerHeight - box.top + 8,
      });
    }
  }, []);

  /* The list fades at whichever edge has more rows behind it. It opens
     with its bottom fade already in place (the list is always longer than
     the popover), and eases only once it has drawn. */
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const update = () => {
      el.toggleAttribute("data-more-above", el.scrollTop > 1);
      el.toggleAttribute("data-more-below", el.scrollTop + el.clientHeight < el.scrollHeight - 1);
    };
    update();
    const frame = requestAnimationFrame(() => el.setAttribute("data-settled", ""));
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", update);
    };
  }, []);

  /* Pinned: focus moves in, and Esc or a click outside closes it. */
  useEffect(() => {
    if (mode !== "pinned") return;
    window.clearTimeout(closeTimer.current);
    setLeaving(false);
    const returnTo = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") leave();
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target && (panel.current?.contains(target) || target.closest("[data-egg-anchor]"))) return;
      leave();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown, true);
      if (returnTo instanceof HTMLElement && panel.current?.contains(document.activeElement)) {
        returnTo.focus({ preventScroll: true });
      }
    };
  }, [mode]);

  /* Scrolling the page closes it either way: it is pinned to where the
     counter was, and would otherwise hang over whatever scrolls under it.
     The list's own scrolling stays inside it (overscroll-behavior). */
  useEffect(() => {
    window.addEventListener("scroll", leave, { passive: true });
    return () => window.removeEventListener("scroll", leave);
  }, []);

  /* Hover: the pointer leaving the counter closes it after a beat, unless
     it moved onto the list. */
  useEffect(() => {
    if (mode !== "hover") return;
    const onLeave = () => {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = window.setTimeout(leave, 160);
    };
    window.addEventListener(LEAVE_EVENT, onLeave);
    return () => {
      window.removeEventListener(LEAVE_EVENT, onLeave);
      window.clearTimeout(closeTimer.current);
    };
  }, [mode]);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={`Easter eggs, ${count} of ${here.length} found`}
      tabIndex={-1}
      className="eggs-popover"
      data-leaving={leaving || undefined}
      style={place}
      onPointerEnter={() => {
        window.clearTimeout(closeTimer.current);
        setLeaving(false);
      }}
      onPointerLeave={(event) => {
        if (mode !== "hover" || event.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        closeTimer.current = window.setTimeout(leave, 160);
      }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === "eggs-out") onClose();
      }}
    >
      <div className="flex items-center gap-2 px-2 pt-1.5 pb-1.5">
        <span aria-hidden className="egg-shape" style={{ "--done": count / here.length } as CSSProperties} />
        <span className="text-sm font-medium text-fg-4">Easter eggs</span>
        {done ? (
          <button type="button" className="eggs-credits link ml-auto text-xs" onClick={rollCredits}>
            Roll the credits
          </button>
        ) : (
          <span className="ml-auto text-xs text-fg-2 tabular-nums">
            {count}/{here.length}
          </span>
        )}
      </div>
      <ol ref={list} className="eggs-list" data-more-below="">
        {sortEggs(EGGS, eggs).map((egg) => {
          const done = eggs.includes(egg.id);
          const away = touch && "computer" in egg && !done;
          return (
            <li key={egg.id} data-done={done || undefined} data-away={away || undefined}>
              <span aria-hidden className="eggs-tick" />
              <span className="min-w-0">
                {done ? <span className="block text-fg-4">{egg.name}</span> : null}
                <span className={done ? "block text-xs text-pretty text-fg-1" : "block text-pretty text-fg-2"}>
                  {hintFor(egg, touch)}
                </span>
                {away ? <span className="block text-fg-1">On a computer</span> : null}
              </span>
              <span className="sr-only">{done ? "Found" : "Not found yet"}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* Typing "grid": the page turns into its own blueprint. Blueprint blue
   on grid paper, the column's edges and a 4px baseline over it, every box
   outlined, and under the pointer the box you point at measured the way
   a browser's inspector does: its margin, padding and content, each with
   its numbers (blueprintBoxes). Typing it again, Esc or a click puts the
   page back. */
function GridOverlay({ onClose }: { onClose: () => void }) {
  const [boxes, setBoxes] = useState<Blueprint | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.blueprint = "";
    let frame = 0;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = document.elementFromPoint(event.clientX, event.clientY);
        const el = target?.closest("main *, header *, footer *");
        if (!(el instanceof HTMLElement)) return setBoxes(null);
        const style = getComputedStyle(el);
        setBoxes(
          blueprintBoxes(el.getBoundingClientRect(), {
            margin: sides(style, "margin"),
            padding: sides(style, "padding"),
            border: sides(style, "border", "-width"),
          }, el.tagName.toLowerCase() + (el.classList[0] ? `.${el.classList[0]}` : "")),
        );
      });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onClose);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      delete root.dataset.blueprint;
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onClose);
      window.removeEventListener("pointermove", onMove);
    };
  }, [onClose]);
  return (
    <div aria-hidden className="grid-overlay">
      <div className="column grid-overlay-column" />
      {boxes ? (
        <>
          <span className="bp-box bp-margin" style={rectStyle(boxes.margin)} />
          <span className="bp-box bp-padding" style={rectStyle(boxes.border)} />
          <span className="bp-box bp-content" style={rectStyle(boxes.content)} />
          <span className="bp-label" style={{ left: boxes.margin.x, top: Math.max(4, boxes.margin.y - 22) }}>
            <b>{boxes.name}</b> {boxes.label}
          </span>
        </>
      ) : null}
    </div>
  );
}

const rectStyle = (rect: Rect): CSSProperties => ({ left: rect.x, top: rect.y, width: rect.width, height: rect.height });
const sides = (style: CSSStyleDeclaration, prop: string, suffix = ""): Sides => {
  const read = (side: string) => Number.parseFloat(style.getPropertyValue(`${prop}-${side}${suffix}`)) || 0;
  return { top: read("top"), right: read("right"), bottom: read("bottom"), left: read("left") };
};

/* Every egg found: the page dims and the credits roll up it, the way a
   game ends: each egg by name, then who made it all. A click, a tap or Esc
   ends it; under reduced motion the credits simply stand there. */
function Credits({ onClose }: { onClose: () => void }) {
  const eggs = useFoundEggs();
  const touch = useTouchDevice();
  const list = EGGS.filter((egg) => eggs.includes(egg.id));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    /* While they roll the page underneath holds still, and the
       screensaver waits its turn (screensaver.tsx). */
    const root = document.documentElement;
    root.dataset.credits = "";
    return () => {
      window.removeEventListener("keydown", onKey);
      delete root.dataset.credits;
    };
  }, [onClose]);
  return (
    <div role="dialog" aria-label="Credits: every Easter egg found" className="credits" onClick={onClose}>
      <div className="credits-stage">
      <div
        className="credits-roll"
        style={{ "--roll": `${12 + list.length * 1.1}s` } as CSSProperties}
        onAnimationEnd={onClose}
      >
        <p className="credits-title">You found every egg.</p>
        <p className="credits-sub">Thank you for poking around.</p>
        <dl>
          {list.map((egg) => (
            <div key={egg.id}>
              <dt>{egg.name}</dt>
              <dd>{hintFor(egg, touch)}</dd>
            </div>
          ))}
        </dl>
        <p className="credits-sub">Made in Berlin by</p>
        <p className="credits-title">Christo Todorov</p>
        <p className="credits-sub">Thanks for playing.</p>
      </div>
      </div>
    </div>
  );
}

/* Lights out: the page goes dark but for a torch around the pointer.
   Esc, a click or typing "goodnight" again turns the lights back on. */
/* The Konami code, which comes from arcade games, puts the site in an
   arcade cabinet. The page is put on the cabinet's screen as itself (a
   live frame of this very page at this scroll position, like the 404
   TV's), filling the viewport so nothing seems to change; then the camera
   pulls back and the cabinet comes into view around it: marquee, side
   art and a bare control deck. While the screen's frame loads, the real
   page powers up as a CRT right away (scanlines, a rolling sweep, "PLAYER
   1 READY"), so the code answers at once; that overlay holds until the
   pull-back starts and fades with it. The page on the screen still
   scrolls and clicks. Esc, a click on the cabinet or the code again
   pushes back in and hands the page back where the screen left it. Under
   reduced motion it just cuts. */
const ARCADE_LEAVE = "arcade:leave";
/* "PLAYER 1 READY" stays up at least this long, even when the screen's
   frame loads at once, so it reads before the camera pulls back. */
const BOOT_MS = 1400;

function Arcade({ onClose }: { onClose: () => void }) {
  const touch = useTouchDevice();
  const [layout, setLayout] = useState(() => arcadeLayout(window.innerWidth, window.innerHeight));
  const [ready, setReady] = useState(false);
  const rig = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const leaving = useRef(false);
  const startY = useRef(window.scrollY);
  const reduced = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches);
  const path = useRef(window.location.pathname);
  const bootedAt = useRef(performance.now());

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const root = document.documentElement;
    const inside = frame.current?.contentWindow;
    let back = startY.current;
    try {
      if (inside && inside.location.pathname === path.current) back = inside.scrollY;
    } catch {}
    const finish = () => {
      delete root.dataset.arcadeLive;
      window.scrollTo(0, back);
      onClose();
    };
    const el = rig.current;
    if (!el || reduced.current || !ready) return finish();
    root.classList.add("arcade-leaving");
    el.animate([{ transform: "none" }, { transform: fullScreen(layout) }], {
      duration: 760,
      easing: "cubic-bezier(0.55, 0, 0.75, 0.1)",
      fill: "forwards",
    }).finished.then(() => {
      root.classList.remove("arcade-leaving");
      finish();
    }, finish);
  }, [layout, onClose, ready]);

  /* The page underneath stays put while the cabinet is up. */
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.arcade = "";
    return () => {
      delete root.dataset.arcade;
      delete root.dataset.arcadeLive;
      root.classList.remove("arcade-leaving");
    };
  }, []);

  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => {
    const onDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") leaveRef.current();
    };
    const onResize = () => setLayout(arcadeLayout(window.innerWidth, window.innerHeight));
    const onLeave = () => leaveRef.current();
    window.addEventListener(ARCADE_LEAVE, onLeave);
    window.addEventListener("keydown", onDown);
    window.addEventListener("resize", onResize);
    /* Keys pressed while the screen has focus come from its own window. */
    const el = frame.current;
    const bind = () => {
      const inside = el?.contentWindow;
      inside?.addEventListener("keydown", onDown);
    };
    el?.addEventListener("load", bind);
    return () => {
      window.removeEventListener(ARCADE_LEAVE, onLeave);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("resize", onResize);
      el?.removeEventListener("load", bind);
    };
  }, []);

  /* The frame has loaded: put it where the reader is, wait until it has
     painted there, then swap it in for the page and pull back. */
  const onLoad = () => {
    if (ready) return;
    const inside = frame.current?.contentWindow;
    const target = startY.current;
    /* The framed page renders its body after load (a lazy route), so it
       is scrolled again each frame until it is tall enough to hold the
       place and has held it for a few frames, for at most 1.5s. */
    const until = performance.now() + 1500;
    let held = 0;
    const settle = () => {
      try {
        if (inside && Math.abs(inside.scrollY - target) > 1) {
          inside.scrollTo(0, target);
          held = 0;
        } else held += 1;
      } catch {
        held = 4;
      }
      if (held >= 4 || performance.now() > until) {
        const wait = reduced.current ? 0 : BOOT_MS - (performance.now() - bootedAt.current);
        if (wait > 0) window.setTimeout(go, wait);
        else go();
      } else requestAnimationFrame(settle);
    };
    const go = () => {
      if (leaving.current) return;
      document.documentElement.dataset.arcadeLive = "";
      setReady(true);
      const el = rig.current;
      if (!el || reduced.current) return;
      el.animate([{ transform: fullScreen(layout) }, { transform: "none" }], {
        duration: 1300,
        easing: "cubic-bezier(0.65, 0, 0.15, 1)",
        fill: "backwards",
      });
    };
    requestAnimationFrame(settle);
  };

  const vars = {
    "--sx": `${layout.x}px`,
    "--sy": `${layout.y}px`,
    "--sw": `${layout.width}px`,
    "--sh": `${layout.height}px`,
    "--marquee": `${MARQUEE}px`,
    "--bezel": `${BEZEL}px`,
    "--deck": `${DECK}px`,
  } as CSSProperties;

  return (
    <div className="arcade" data-ready={ready || undefined}>
      {/* The code answers at once: the real page powers up as a CRT while
          the screen's frame loads, then fades as the camera pulls back. */}
      <div aria-hidden className="arcade-boot">
        <span className="arcade-boot-sweep" />
        <span className="arcade-boot-text">
          PLAYER 1<span>READY</span>
        </span>
      </div>
      {/* A click anywhere off the screen steps back out. */}
      <div aria-hidden className="arcade-room" onClick={leave} />
      <div ref={rig} className="arcade-rig" style={vars}>
        <div aria-hidden className="arcade-side arcade-side-left" onClick={leave} />
        <div aria-hidden className="arcade-side arcade-side-right" onClick={leave} />
        <div aria-hidden className="arcade-body" onClick={leave} />
        <div aria-hidden className="arcade-marquee">
          <span className="arcade-title">CHROXIFY</span>
        </div>
        <div className="arcade-screen">
          <iframe
            ref={frame}
            title="This site, on the arcade's screen"
            src={window.location.pathname}
            onLoad={onLoad}
            style={{ width: window.innerWidth, height: window.innerHeight, scale: String(layout.scale) }}
          />
          <Shader
            fragment={CRT}
            transparent
            maxPixelRatio={2}
            fallback="transparent"
            className="arcade-crt"
            style={{ position: "absolute", inset: 0 }}
          />
          <div aria-hidden className="arcade-glass" />
        </div>
        <div aria-hidden className="arcade-deck" onClick={leave}>
          <div className="arcade-deck-top">
            <span className="arcade-deck-label">1 PLAYER</span>
            <span className="arcade-deck-label">{touch ? "TAP TO EXIT" : "ESC TO EXIT"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function LightsOut({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const onMove = (event: PointerEvent) => {
      el?.style.setProperty("--x", `${event.clientX}px`);
      el?.style.setProperty("--y", `${event.clientY}px`);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onClose);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onClose);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return <div ref={ref} aria-hidden className="lights-out" />;
}
