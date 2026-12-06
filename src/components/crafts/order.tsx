import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DemoFrame } from "@/components/article";
import { Icon } from "@/components/ui";
import { cx } from "@/lib/cx";
import { EASE, SPRING } from "@/lib/motion";
import { DEMO_BUTTON_LABEL } from "./demo-button";
import { orderProgress } from "./logic";

type Phase = "rest" | "running" | "placed";

/* The button's height, and the card's: its header row, each check's line
   and the space under the last line. */
const HEADER = 28;
const LINE = 20;
const FOOT = 8;
const CARD = 196;
/* Space either side of a label, as on the Sign up button. */
const PAD = 14;
/* How long "Order placed" stays before the button resets. */
const PLACED_MS = 1400;

/* A label that changes softly, in place: the old one shrinks to 85% as
   it blurs away while the new one grows from 85% out of the blur. */
const SWAP = {
  initial: { opacity: 0, scale: 0.85, filter: "blur(4px)" },
  animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
  exit: { opacity: 0, scale: 0.85, filter: "blur(4px)" },
  transition: { duration: 0.24, ease: EASE.out },
};

/* The same blue button as Sign up that opens into a small card while the
   order's checks run: each check fades in under the last and its status
   blurs over to its done label in blue, then the card folds back into the
   button, which says the order is placed beside a check. Widths come from the labels, measured, so every
   state has the same padding either side. */
export function Order() {
  const [phase, setPhase] = useState<Phase>("rest");
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(0);
  const orderLabel = useRef<HTMLSpanElement>(null);
  const placedLabel = useRef<HTMLSpanElement>(null);
  const [labels, setLabels] = useState({ order: 38, placed: 86 });

  useLayoutEffect(() => {
    const measure = () =>
      setLabels({ order: orderLabel.current?.offsetWidth ?? 38, placed: placedLabel.current?.offsetWidth ?? 86 });
    measure();
    void document.fonts?.ready.then(measure);
  }, []);

  useEffect(() => {
    if (phase === "running") {
      started.current = performance.now();
      let frame = requestAnimationFrame(function tick(now) {
        const time = now - started.current;
        setElapsed(time);
        if (orderProgress(time).finished) setPhase("placed");
        else frame = requestAnimationFrame(tick);
      });
      return () => cancelAnimationFrame(frame);
    }
    if (phase === "placed") {
      const timer = window.setTimeout(() => {
        setPhase("rest");
        setElapsed(0);
      }, PLACED_MS);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  const { lines } = orderProgress(elapsed);
  const running = phase === "running";
  const size = running
    ? { width: CARD, height: HEADER + lines.length * LINE + FOOT }
    : { width: (phase === "placed" ? labels.placed : labels.order) + PAD * 2, height: HEADER };
  const title = phase === "placed" ? "Order placed" : running ? "Placing order" : "Order";
  const fill = { duration: 0.28, ease: EASE.out };

  return (
    <motion.button
      type="button"
      onClick={() => phase === "rest" && setPhase("running")}
      aria-disabled={phase !== "rest"}
      aria-live="polite"
      className={cx(
        DEMO_BUTTON_LABEL,
        "relative overflow-hidden rounded-[14px]",
        phase === "rest" ? "cursor-pointer" : "cursor-default",
      )}
      initial={false}
      animate={size}
      transition={SPRING.smooth}
      whileTap={phase === "rest" ? { scale: 0.96 } : undefined}
    >
      {/* The blue button and the quiet card it becomes cross-fade under
          the content while the shape springs, so the colour rides the
          same motion as the size. */}
      <motion.span
        aria-hidden
        className="absolute inset-0 bg-primary-4 shadow-control"
        initial={false}
        animate={{ opacity: running ? 0 : 1 }}
        transition={fill}
      />
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-[inherit] bg-bg-1 shadow-hairline"
        initial={false}
        animate={{ opacity: running ? 1 : 0 }}
        transition={fill}
      />
      {/* Hidden copies, measured for the button's widths. */}
      <span aria-hidden className="invisible absolute whitespace-nowrap">
        <span ref={orderLabel}>Order</span>
        <span ref={placedLabel} className="inline-flex items-center gap-1.5">
          <Icon name="IconCircleCheck" />
          Order placed
        </span>
      </span>
      <span
        className={cx(
          "absolute inset-x-0 top-0 grid h-7 place-items-center whitespace-nowrap transition-colors duration-(--duration-move)",
          running ? "text-xs text-fg-2" : "text-sm text-primary-foreground",
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={title} {...SWAP} className="col-start-1 row-start-1 inline-flex items-center gap-1.5">
            {phase === "placed" ? <Icon name="IconCircleCheck" /> : null}
            {title}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="absolute inset-x-0 flex flex-col px-3.5" style={{ top: HEADER }}>
        <AnimatePresence initial={false}>
          {running
            ? lines.map((line) => (
                <motion.span
                  key={line.label}
                  className="flex h-5 items-center justify-between text-xs"
                  initial={{ opacity: 0, filter: "blur(3px)" }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  transition={{ duration: 0.26, ease: EASE.out, delay: 0.08 }}
                >
                  <span className="text-fg-2">{line.label}</span>
                  <span className="grid justify-items-end">
                    <AnimatePresence initial={false} mode="popLayout">
                      <motion.span
                        key={line.status}
                        {...SWAP}
                        className={cx("col-start-1 row-start-1 origin-right", line.done ? "text-primary-text" : "text-fg-2")}
                      >
                        {line.status}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </motion.span>
              ))
            : null}
        </AnimatePresence>
      </span>
    </motion.button>
  );
}

export function OrderDemo() {
  return (
    <DemoFrame
      caption="Press Order."
    >
      <Order />
    </DemoFrame>
  );
}
