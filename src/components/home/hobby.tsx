import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Hobby } from "@/content/home";
import { found } from "@/lib/eggs";
import { hobbySeen, sayHiPath, skiSlope } from "@/lib/hobby";

/* A hobby in the bio's last line, with a small egg on hover (or focus, or
   a tap on a phone):
   - meeting new people: a hand-drawn arrow curls up to my contacts at the
     top and writes "say hi!" beside them, then fades when you move on;
   - traveling: a small plane taxis along the top of the word and takes
     off, the letters lifting in its wake;
   - skiing: the word tips into a slope from its S, then a skier rides
     down the letters.
   Hovering all three finds the Hobbies egg. Under reduced motion only the
   arrow and its words show, without drawing themselves. */
export function HobbyWord({ text, hobby }: { text: string; hobby: Hobby }) {
  const [on, setOn] = useState(false);
  const word = useRef<HTMLSpanElement>(null);

  const letters = useRef<HTMLSpanElement>(null);
  const start = () => {
    const box = letters.current;
    if (box) {
      const slope = skiSlope(box.offsetWidth, text.length);
      box.style.setProperty("--ski-angle", `${slope}deg`);
    }
    setOn(true);
    if (hobbySeen(hobby)) found("hobbies");
  };
  const stop = () => setOn(false);

  return (
    <span
      ref={word}
      tabIndex={0}
      className="hobby rounded-[0.25rem]"
      data-hobby={hobby}
      data-on={on || undefined}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") start();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") stop();
      }}
      onPointerUp={(event) => {
        if (event.pointerType === "mouse") return;
        if (on) stop();
        else start();
      }}
      onFocus={start}
      onBlur={stop}
    >
      {hobby === "people" ? (
        text
      ) : (
        /* The word is read once, from the hidden copy: a span cannot carry
           a label, and its letters are boxes of their own. */
        <>
          <span className="sr-only">{text}</span>
          <span ref={letters} aria-hidden className="hobby-letters" style={{ "--n": text.length } as CSSProperties}>
            {[...text].map((letter, index) => (
              <span key={index} aria-hidden className="hobby-letter" style={{ "--i": index } as CSSProperties}>
                {letter}
              </span>
            ))}
            {hobby === "skiing" && on ? <Skier /> : null}
            {hobby === "traveling" && on ? <Plane /> : null}
          </span>
        </>
      )}
      {hobby === "people" ? <SayHi on={on} from={word} /> : null}
    </span>
  );
}

/* The arrow and "say hi!", drawn over the page from the words up to the
   contact links (.identity-contacts), which stay at the top as the page
   scrolls. It follows them while it shows and fades out when you leave. */
function SayHi({ on, from }: { on: boolean; from: React.RefObject<HTMLSpanElement | null> }) {
  const [shown, setShown] = useState(false);
  const [path, setPath] = useState<ReturnType<typeof sayHiPath> | null>(null);

  useEffect(() => {
    if (on) setShown(true);
  }, [on]);

  useEffect(() => {
    if (!shown) return;
    let frame = 0;
    const measure = () => {
      const words = from.current?.getBoundingClientRect();
      const contacts = document.querySelector(".identity-contacts")?.getBoundingClientRect();
      setPath(words && contacts && contacts.width > 0 ? sayHiPath(words, contacts, window.innerWidth) : null);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [shown, from]);

  if (!shown || !path) return null;
  return createPortal(
    <svg
      aria-hidden
      className="say-hi"
      data-leaving={on ? undefined : ""}
      onAnimationEnd={(event) => {
        if (event.animationName === "say-hi-out") setShown(false);
      }}
    >
      <path className="say-hi-line" d={path.line} pathLength={1} />
      <path className="say-hi-head" d={path.head} pathLength={1} />
      <text className="say-hi-text" x={path.text.x} y={path.text.y} textAnchor={path.text.anchor}>
        say hi!
      </text>
    </svg>,
    document.body,
  );
}

/* A small airliner in the look of a native emoji (soft gradients, a lit
   top edge, a glossy cockpit), drawn side on with its nose to the right
   so it taxis along the word level and noses up to take off (global.css):
   the system emoji points up and to the right and differs per platform. */
function Plane() {
  return (
    <span aria-hidden className="hobby-plane">
      <svg viewBox="0 0 32 32" className="hobby-art">
        <defs>
          <linearGradient id="hp-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.55" stopColor="#e9edf3" />
            <stop offset="1" stopColor="#b9c2d0" />
          </linearGradient>
          <linearGradient id="hp-wing" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d7dde7" />
            <stop offset="1" stopColor="#9aa5b8" />
          </linearGradient>
          <linearGradient id="hp-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a9b3c4" />
            <stop offset="1" stopColor="#7d889c" />
          </linearGradient>
          <linearGradient id="hp-tail" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5aa2ff" />
            <stop offset="1" stopColor="#1f5fd6" />
          </linearGradient>
          <linearGradient id="hp-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7fb8ff" />
            <stop offset="1" stopColor="#1d3f7a" />
          </linearGradient>
          <linearGradient id="hp-engine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c9d0dc" />
            <stop offset="1" stopColor="#6f7a8f" />
          </linearGradient>
        </defs>
        <path d="M14.6 15.4 L19.6 8.8 C19.8 8.5 20.1 8.4 20.4 8.4 H22 C22.4 8.4 22.6 8.8 22.4 9.1 L19.4 15.4Z" fill="url(#hp-far)" />
        <path d="M3.4 15.2 L4.6 8.2 C4.7 7.8 5 7.6 5.4 7.6 H7.2 C7.6 7.6 7.9 7.8 8 8.2 L10 15.2Z" fill="url(#hp-tail)" />
        <path
          d="M2.8 15.4 C2.8 14.2 3.7 13.4 5 13.4 H24.4 C27.8 13.4 30 14.9 30.2 16.4 C30 18 27.8 19 24.4 19 H5.8 C4 19 2.8 17.8 2.8 15.4Z"
          fill="url(#hp-body)"
        />
        <path d="M5 14 H24.4 C26.6 14 28.2 14.6 29.2 15.4" fill="none" stroke="#ffffff" strokeWidth="0.7" strokeLinecap="round" opacity="0.9" />
        <path d="M26 14.4 C27.6 14.7 28.8 15.4 29.3 16.2 H26.3 C26 16.2 25.8 16 25.8 15.7Z" fill="url(#hp-glass)" />
        <path d="M26.4 14.8 C27.2 15 27.9 15.3 28.3 15.6" fill="none" stroke="#d6e8ff" strokeWidth="0.45" strokeLinecap="round" />
        {[8.6, 10.9, 13.2, 15.5, 17.8, 20.1, 22.4].map((x) => (
          <rect key={x} x={x} y="14.9" width="1.25" height="1.45" rx="0.6" fill="url(#hp-glass)" />
        ))}
        <path d="M4.6 17.3 H27.2" stroke="#2f7bf0" strokeWidth="0.8" strokeLinecap="round" />
        <path d="M13 17.2 L18.4 24.6 C18.6 24.9 18.9 25 19.2 25 H21 C21.4 25 21.7 24.6 21.5 24.2 L19.8 17.2Z" fill="url(#hp-wing)" />
        <rect x="16.9" y="19.3" width="4.6" height="2.2" rx="1.1" fill="url(#hp-engine)" />
        <ellipse cx="21.3" cy="20.4" rx="0.5" ry="0.85" fill="#3a4357" />
        <path d="M4.2 16.4 L2.4 19.4 C2.2 19.7 2.4 20 2.8 20 H4.6 C4.9 20 5.1 19.9 5.3 19.6 L7.8 16.4Z" fill="url(#hp-tail)" />
      </svg>
    </span>
  );
}

/* A skier in a tuck in the look of a native emoji (rounded volumes, soft
   gradients, a glossy helmet and goggles), facing down the slope to the
   right with skis flat under it, so it sits on the letters at the angle
   global.css tilts it to; the system emoji faces left and floats above
   its skis. */
function Skier() {
  return (
    <span aria-hidden className="hobby-skier">
      <svg viewBox="0 0 32 32" className="hobby-art">
        <defs>
          <linearGradient id="hs-jacket" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff6b6b" />
            <stop offset="1" stopColor="#d6262e" />
          </linearGradient>
          <linearGradient id="hs-pants" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a5fb0" />
            <stop offset="1" stopColor="#1b2f63" />
          </linearGradient>
          <radialGradient id="hs-helmet" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#6fb0ff" />
            <stop offset="1" stopColor="#1f56c9" />
          </radialGradient>
          <linearGradient id="hs-goggle" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffe08a" />
            <stop offset="0.5" stopColor="#ffaa1f" />
            <stop offset="1" stopColor="#ff6a3d" />
          </linearGradient>
          <radialGradient id="hs-skin" cx="0.4" cy="0.35" r="0.8">
            <stop offset="0" stopColor="#ffdcbd" />
            <stop offset="1" stopColor="#e9a97f" />
          </radialGradient>
          <linearGradient id="hs-ski" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffd23f" />
            <stop offset="1" stopColor="#ff9f1a" />
          </linearGradient>
        </defs>
        <path d="M10.2 15.6 L4.6 26.2" stroke="#8a93a6" strokeWidth="1" strokeLinecap="round" />
        <path d="M13.6 16.2 L8.6 26.6" stroke="#6b7488" strokeWidth="1" strokeLinecap="round" />
        <circle cx="4.9" cy="25.6" r="0.7" fill="#6b7488" />
        <path d="M11.8 20.6 L14.8 24 L12.4 27.4" fill="none" stroke="url(#hs-pants)" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13.2 19.5 L17.6 22.6 L15.6 27.2" fill="none" stroke="url(#hs-pants)" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14.6 26.8 H17.4 M11.4 27.1 H14.2" stroke="#2b2f3a" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M10.8 20.8 C10 17.4 12.4 13 16.8 12.3 C18.9 12 20.3 13.5 19.6 15.3 L16.5 20.5 C15 22.1 11.8 22.7 10.8 20.8Z" fill="url(#hs-jacket)" />
        <path d="M12.6 15.6 C13.6 14 15 13 16.6 12.8" fill="none" stroke="#ffb3b3" strokeWidth="0.8" strokeLinecap="round" opacity="0.9" />
        <path d="M16.4 14.6 L12.9 16.6" stroke="#c4242b" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="12.5" cy="16.8" r="1.25" fill="#2b2f3a" />
        <circle cx="20.7" cy="10.5" r="3.1" fill="url(#hs-skin)" />
        <path d="M17.4 10.4 C17.3 7.5 19.4 6.3 21.3 6.5 C23.5 6.7 24.4 8.5 23.9 10.1 Z" fill="url(#hs-helmet)" />
        <path d="M18.8 7.8 C19.4 7.2 20.3 6.9 21.2 7" fill="none" stroke="#cfe5ff" strokeWidth="0.6" strokeLinecap="round" />
        <rect x="21.1" y="9.4" width="3.3" height="1.9" rx="0.95" fill="url(#hs-goggle)" stroke="#2b2f3a" strokeWidth="0.55" />
        <path d="M21.8 9.9 H23" stroke="#fff6d6" strokeWidth="0.45" strokeLinecap="round" />
        <path d="M5.4 28.6 H24.6 C25.9 28.6 26.8 28 27.2 27" fill="none" stroke="url(#hs-ski)" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M5.4 29.3 H24.4" stroke="#b86a00" strokeWidth="0.4" strokeLinecap="round" opacity="0.6" />
      </svg>
    </span>
  );
}
