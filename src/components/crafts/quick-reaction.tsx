import { motion, useReducedMotion } from "motion/react";
import { type KeyboardEvent, type MouseEvent, useRef, useState } from "react";
import { DemoFrame } from "@/components/article";
import { cx } from "@/lib/cx";
import { type Burst, burst, isDoubleTap } from "./logic";

const REACTIONS = ["👍", "👎", "❤️", "😂", "🤩"] as const;
const PER_TAP = 4;
/* How long one burst lives: its flight plus a little slack. */
const LIFE_MS = 1700;

type Piece = Burst & { key: number; emoji: string; index: number };
type Ripple = { key: number; x: number; y: number };

/* Double tap the pad to throw the chosen reaction up from where you
   tapped, as Family and Honk do. Enter or Space throws it from the middle. */
export function QuickReaction() {
  const [chosen, setChosen] = useState<string>(REACTIONS[0]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [ripple, setRipple] = useState<Ripple | null>(null);
  const pad = useRef<HTMLDivElement>(null);
  const lastTap = useRef(0);
  const next = useRef(0);
  /* Under reduced motion the throw would only snap off the pad, so each
     reaction fades in where it was tapped and out again, without moving. */
  const still = useReducedMotion() === true;

  function throwAt(x: number, y: number) {
    const born = next.current;
    next.current += PER_TAP;
    const fresh = burst(x, y, PER_TAP).map((piece, index) => ({ ...piece, key: born + index, emoji: chosen, index }));
    setPieces((list) => [...list, ...fresh]);
    setRipple({ key: born, x, y });
    window.setTimeout(() => {
      setPieces((list) => list.filter((piece) => piece.key < born || piece.key >= born + PER_TAP));
    }, LIFE_MS);
  }

  function onClick(event: MouseEvent<HTMLDivElement>) {
    const now = performance.now();
    if (isDoubleTap(now, lastTap.current)) {
      const rect = pad.current?.getBoundingClientRect();
      if (rect) throwAt(event.clientX - rect.left, event.clientY - rect.top);
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    const rect = pad.current?.getBoundingClientRect();
    if (rect) throwAt(rect.width / 2, rect.height / 2);
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div
        ref={pad}
        role="button"
        tabIndex={0}
        aria-label={`Double tap to react with ${chosen}`}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className="relative flex size-36 cursor-pointer items-center justify-center rounded-nested bg-bg-1 text-center text-xs text-fg-2 shadow-hairline select-none corner-squircle"
      >
        Double tap
        <br />
        to react
        {ripple ? (
          <motion.span
            key={ripple.key}
            aria-hidden
            className="pointer-events-none absolute size-4 rounded-pill bg-fg-a2"
            style={{ left: ripple.x - 8, top: ripple.y - 8 }}
            /* Pops in, holds where the finger was, then swells as it fades. */
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1, 1, 1.8], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 0.8, times: [0, 0.18, 0.55, 1], ease: "easeOut" }}
          />
        ) : null}
        {pieces.map((piece) => (
          <motion.span
            key={piece.key}
            aria-hidden
            className="pointer-events-none absolute z-10 text-2xl leading-none will-change-transform"
            style={{ left: piece.x - 12, top: piece.y - 12 }}
            initial={still ? { opacity: 0, x: piece.drift / 2 } : { scale: 0, rotate: piece.tilt }}
            animate={
              still
                ? { opacity: [0, 1, 0] }
                : { scale: [0, 1.25], x: [0, piece.drift], y: [0, 32 + piece.lift, -300 + piece.lift] }
            }
            transition={
              still
                ? { duration: 1.2, times: [0, 0.3, 1] }
                : {
                    scale: { duration: 1, ease: "easeInOut" },
                    default: { duration: 1.5, times: [0, 0.3, 1], ease: "easeInOut" },
                  }
            }
          >
            {piece.emoji}
          </motion.span>
        ))}
      </div>
      <div role="radiogroup" aria-label="Reaction" className="flex gap-2">
        {REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            role="radio"
            aria-checked={chosen === emoji}
            onClick={() => setChosen(emoji)}
            className={cx(
              "flex size-8 cursor-pointer items-center justify-center rounded-pill pt-0.5 text-sm leading-none",
              "transition-[background-color,scale] duration-(--duration-state) ease-out active:scale-90",
              chosen === emoji ? "bg-bg-3 shadow-hairline" : "bg-bg-1 hover:bg-bg-3",
            )}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

export function QuickReactionDemo() {
  return (
    <DemoFrame height={340} caption="Double tap anywhere.">
      <QuickReaction />
    </DemoFrame>
  );
}
