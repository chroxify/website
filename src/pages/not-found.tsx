import { type PointerEvent, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Code, Kbd, TextLink } from "@/components/ui";
import { found } from "@/lib/eggs";
import { crafts, posts, work } from "@/content/collections";
import { channel, type Channel, LUCKY, luckyPick, NO_SIGNAL, osd, type RemoteAction, remoteKey, swipeStep, TEST_CARD, tune } from "@/lib/lost";
import { type Point, swipeDirection } from "@/lib/touch";
import { useTitle } from "@/lib/title";

/* The page that is not there, in the type of every other page: its title
   and one line under it, as an article starts. */
export function NotFoundPage() {
  const [location] = useLocation();
  useTitle("Not found");

  return (
    <div className="flex flex-col">
      <h1 className="text-base leading-5 font-medium text-fg-4">Not found</h1>
      <p className="text-sm leading-[18px] text-pretty text-fg-2">
        Nothing lives at <Code>{location}</Code>. Try the <TextLink href="/" className="font-medium">home page</TextLink>, or the remote under the set.
      </p>
      <LostChannel />
    </div>
  );
}

/* Every page the lucky channel can land on: the published posts, the
   crafts and the case studies. */
const LUCKY_PAGES: readonly Channel[] = [
  ...posts.filter((post) => !post.meta.draft).map((post) => ({ number: LUCKY, name: post.meta.title, path: `/writing/${post.meta.slug}` })),
  ...crafts.map((craft) => ({ number: LUCKY, name: craft.meta.title, path: `/crafts/${craft.meta.slug}` })),
  ...work.map((item) => ({ number: LUCKY, name: item.meta.title, path: `/work/${item.meta.slug}` })),
];

/* How long the snow holds between two channels, as an old set takes a
   moment to find the next one. */
const TUNING_MS = 260;

/* A small old TV, tuned to the page that is not there: snow and "No
   signal". The remote under it (or the arrows, + and −, or a digit,
   anywhere on the page) tunes to the pages that are; clicking the picture,
   OK or Enter goes to the one on screen. One turn below the first page is the set's own test card,
   an Easter egg. The snow is drawn small and shown with its pixels kept
   square; it runs only while it shows, on screen, in a visible tab, and
   under reduced motion it is one still frame. */
function LostChannel() {
  const [, navigate] = useLocation();
  const [number, setNumber] = useState(NO_SIGNAL);
  const [tuning, setTuning] = useState(false);
  const [lucky, setLucky] = useState<Channel | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const timer = useRef(0);
  const current = number === LUCKY && lucky ? lucky : channel(number);
  const snowing = tuning || number === NO_SIGNAL;

  const go = (next: number) => {
    window.clearTimeout(timer.current);
    setTuning(true);
    setNumber(next);
    if (next === TEST_CARD) found("lost");
    timer.current = window.setTimeout(() => setTuning(false), TUNING_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /* The snow: random grey per pixel at the set's own resolution. */
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || !snowing) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const image = ctx.createImageData(el.width, el.height);
    const draw = () => {
      const data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.random() * 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
    };
    draw();
    if (reduced) return;
    let visible = true;
    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      /* Snow at about 30 frames a second is snow; 60 only costs more. */
      if (now - last > 32) {
        last = now;
        draw();
      }
      frame = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      if (visible) start();
    });
    seen.observe(el);
    const onVisibility = () => {
      if (!document.hidden) start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [snowing]);

  const watch = () => {
    if (!tuning && current.path) navigate(current.path);
  };
  /* A finger swiping across the glass turns the dial (lost.ts swipeStep);
     the glass lets the page scroll up and down (`touch-action: pan-y`), and
     the click a swipe can leave behind does not also watch the channel. */
  const swipe = useRef<{ from: Point; at: number } | null>(null);
  const swiped = useRef(false);
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== "touch") return;
    swipe.current = { from: { x: event.clientX, y: event.clientY }, at: event.timeStamp };
    swiped.current = false;
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start || event.pointerType !== "touch") return;
    const step = swipeStep(swipeDirection(start.from, { x: event.clientX, y: event.clientY }, event.timeStamp - start.at));
    if (step === null) return;
    swiped.current = true;
    act({ kind: "tune", step });
  };
  const act = (action: RemoteAction) => {
    if (action.kind === "lucky") {
      const pick = luckyPick(LUCKY_PAGES, number === LUCKY ? (lucky?.path ?? null) : null);
      if (!pick) return;
      setLucky(pick);
      go(LUCKY);
    } else if (action.kind === "tune") go(tune(number === LUCKY ? NO_SIGNAL : number, action.step));
    else if (action.kind === "channel") go(action.number);
    else watch();
  };
  /* The keys work from anywhere on the page, not only on the focused set,
     except while typing or when Enter belongs to a focused link or button. */
  const actRef = useRef(act);
  actRef.current = act;
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      const action = remoteKey(event.key);
      if (!action) return;
      if (action.kind === "watch" && target?.closest("a, button")) return;
      event.preventDefault();
      actRef.current(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const state = snowing ? "snow" : number === TEST_CARD ? "card" : "page";
  return (
    <div className="mt-6 flex flex-col gap-3">
      <div className="tv-set">
      <div
        role="button"
        tabIndex={0}
        aria-label={`TV, ${osd(number)}, ${current.name}${current.path ? `. Enter goes to ${current.path}` : ""}`}
        className="tv"
        data-state={state}
        onClick={() => {
          if (swiped.current) swiped.current = false;
          else watch();
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipe.current = null;
        }}
      >        <canvas ref={canvas} width={160} height={90} className="tv-snow" aria-hidden />
        <div aria-hidden className="tv-bars">
          {["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"].map((colour) => (
            <span key={colour} style={{ background: colour }} />
          ))}
        </div>
        {state === "page" && current.path ? <TvPicture key={current.path} path={current.path} /> : null}
        <div aria-hidden className="tv-picture">
          {state === "page" ? (
            <span className="tv-caption">
              <span className="tv-title">{current.name}</span>
              <span className="tv-sub">{current.path}</span>
            </span>
          ) : state === "card" ? (
            <span className="tv-card">Thanks for tuning in</span>
          ) : number === NO_SIGNAL ? (
            <span className="tv-title">No signal</span>
          ) : null}
        </div>
        <span aria-hidden className="tv-osd">
          {osd(number)}
        </span>
        <span aria-hidden className="tv-glass" />
      </div>
      <Remote number={number} onAction={act} />
      </div>
      <p className="hidden text-xs text-fg-2 touch:block">Swipe across the set to change channel, tap it to watch, or Lucky for a page at random.</p>
      <p className="hidden text-xs text-fg-2 sm:block touch:hidden">
        Or <Kbd>↑</Kbd> <Kbd>↓</Kbd>, <Kbd>+</Kbd> <Kbd>−</Kbd> or a number on your keyboard, <Kbd>R</Kbd> for a random page, and <Kbd>↵</Kbd> to watch.
      </p>
    </div>
  );
}

/* What a channel shows: the page itself, live, in a frame the width of a
   laptop screen scaled down to the set. It is only a picture (no pointer,
   no focus), finds no eggs and never sleeps (lib/embedded.ts), and comes
   up out of the snow once it has loaded. */
const SCREEN_WIDTH = 1280;
function TvPicture({ path }: { path: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / SCREEN_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} aria-hidden className="tv-screen" data-ready={ready || undefined}>
      {scale > 0 ? (
        <iframe
          title=""
          src={path}
          tabIndex={-1}
          loading="lazy"
          scrolling="no"
          onLoad={() => setReady(true)}
          style={{ width: SCREEN_WIDTH, height: (SCREEN_WIDTH * 9) / 16, scale: String(scale) }}
        />
      ) : null}
    </div>
  );
}

/* The set's remote, lying under it as wide as the screen: one clean bar
   with the channel rocker, the number keys, Lucky (a page of the site at
   random) and OK. Its light blinks as it sends. */
function Remote({ number, onAction }: { number: number; onAction: (action: RemoteAction) => void }) {
  const [sending, setSending] = useState(0);
  const press = (action: RemoteAction) => {
    setSending((n) => n + 1);
    onAction(action);
  };
  return (
    <div className="remote" role="group" aria-label="Remote">
      <span key={sending} aria-hidden className="remote-led" data-sending={sending > 0 || undefined} />
      <div className="remote-group">
        <button type="button" aria-label="Channel down" onClick={() => press({ kind: "tune", step: -1 })}>
          <svg viewBox="0 0 12 12" aria-hidden>
            <path d="M3 4.5 6 7.5l3-3" />
          </svg>
        </button>
        <span aria-hidden className="remote-label">CH</span>
        <button type="button" aria-label="Channel up" onClick={() => press({ kind: "tune", step: 1 })}>
          <svg viewBox="0 0 12 12" aria-hidden>
            <path d="M3 7.5 6 4.5l3 3" />
          </svg>
        </button>
      </div>
      <div className="remote-group remote-pad">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`Channel ${n}`}
            aria-pressed={number === n}
            onClick={() => press({ kind: "channel", number: n })}
          >
            {n}
          </button>
        ))}
      </div>
      <span className="remote-spacer" aria-hidden />
      <button type="button" className="remote-key" aria-pressed={number === LUCKY} onClick={() => press({ kind: "lucky" })}>
        Lucky
      </button>
      <button type="button" className="remote-key remote-ok" aria-label="Watch this channel" onClick={() => press({ kind: "watch" })}>
        OK
      </button>
    </div>
  );
}
