import { motion } from "motion/react";
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DemoFrame } from "@/components/article";
import { Icon } from "@/components/ui";
import { cx } from "@/lib/cx";
import { SPRING, TWEEN } from "@/lib/motion";
import { DEMO_BUTTON } from "./demo-button";

type Phase = "rest" | "open" | "sending" | "joined";

/* How long the pretend request takes, and how long "You're in" stays. */
const SEND_MS = 1600;
const JOINED_MS = 2000;

/* The field's width when open. The button's widths come from its labels,
   measured, so every state has the same padding either side. */
const OPEN = 240;
/* Space either side of a label, and the spinner with its gap. A glyph
   carries a little air inside its box, so the spinner's side of the
   button gives back 2px and both sides read the same. */
const PAD = 14;
const SPINNER = 14 + 6;
const GLYPH_AIR = 2;

/* A Sign up button that opens into an email field beside itself. The
   second press sends; the label rolls over to say you're in, then the
   whole thing folds back. Nothing is sent anywhere. */
export function Waitlist() {
  const [phase, setPhase] = useState<Phase>("rest");
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const signUp = useRef<HTMLSpanElement>(null);
  const joinedLabel = useRef<HTMLSpanElement>(null);
  const [labels, setLabels] = useState({ signUp: 48, joined: 80 });

  useLayoutEffect(() => {
    const measure = () =>
      setLabels({ signUp: signUp.current?.offsetWidth ?? 48, joined: joinedLabel.current?.offsetWidth ?? 80 });
    measure();
    void document.fonts?.ready.then(measure);
  }, []);

  useEffect(() => {
    if (phase === "open") input.current?.focus();
    if (phase === "sending") {
      const timer = window.setTimeout(() => {
        form.current?.reset();
        setPhase("joined");
      }, SEND_MS);
      return () => window.clearTimeout(timer);
    }
    if (phase === "joined") {
      const timer = window.setTimeout(() => setPhase("rest"), JOINED_MS);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (phase === "open") setPhase("sending");
  }

  const open = phase === "open" || phase === "sending";
  const sending = phase === "sending";
  const button =
    phase === "joined"
      ? labels.joined + PAD * 2
      : sending
        ? labels.signUp + SPINNER + PAD * 2 - GLYPH_AIR
        : labels.signUp + PAD * 2;
  const width = open ? OPEN : button + 4;

  return (
    <motion.form
      ref={form}
      onSubmit={onSubmit}
      className="relative flex h-8 justify-end"
      initial={false}
      animate={{ width }}
      transition={SPRING.smooth}
    >
      <motion.input
        ref={input}
        type="email"
        required
        placeholder="Email"
        aria-label="Email"
        tabIndex={open ? 0 : -1}
        disabled={!open || sending}
        className="absolute inset-0 h-8 w-full rounded-pill bg-bg-1 pr-24 pl-3.5 text-sm text-fg-4 shadow-hairline outline-none placeholder:text-fg-2 focus-visible:shadow-[inset_0_0_0_1px_var(--primary-3)]"
        initial={false}
        animate={{ opacity: open ? 1 : 0, scale: open ? 1 : 0.6 }}
        transition={TWEEN.move}
      />
      <motion.button
        type={open ? "submit" : "button"}
        onClick={(event) => {
          if (phase !== "rest") return;
          event.preventDefault();
          setPhase("open");
        }}
        aria-disabled={sending || phase === "joined"}
        className={cx(
          "relative z-10 m-0.5 flex items-center justify-center overflow-hidden",
          DEMO_BUTTON,
          sending || phase === "joined" ? "cursor-default" : "cursor-pointer",
          sending && "opacity-70",
        )}
        initial={false}
        animate={{ width: button }}
        transition={SPRING.smooth}
        whileTap={phase === "rest" || phase === "open" ? { scale: 0.96 } : undefined}
      >
        <motion.span
          className="flex flex-col items-center"
          initial={false}
          animate={{ y: phase === "joined" ? -14 : 14 }}
          transition={SPRING.snappy}
        >
          <span
            className="flex h-7 items-center gap-1.5 whitespace-nowrap"
            style={{ translate: sending ? `${-GLYPH_AIR / 2}px 0` : undefined }}
          >
            {sending ? <Icon name="IconLoader" className="spinner" /> : null}
            <span ref={signUp}>Sign up</span>
          </span>
          <span ref={joinedLabel} className="flex h-7 items-center whitespace-nowrap">
            You're in
          </span>
        </motion.span>
      </motion.button>
    </motion.form>
  );
}

export function WaitlistDemo() {
  return (
    <DemoFrame caption="Nothing is sent.">
      <Waitlist />
    </DemoFrame>
  );
}
