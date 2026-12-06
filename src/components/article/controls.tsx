import { animate, motion, useMotionValue, useTransform } from "motion/react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cx } from "@/lib/cx";
import { SPRING } from "@/lib/motion";
import { snapValue, trackFraction } from "./logic";

/* The controls that drive a demo, in a row under its stage. Each one is
   controlled: the demo holds the value and passes it down, so one value
   can drive the demo and show in the text at once. */
export function Controls({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("flex flex-wrap items-center gap-x-6 gap-y-3", className)}>{children}</div>;
}

/* A range: the label, the track and the value read out in mono. A native
   range input underneath, so arrows, Page Up and Down, Home and End all
   work, and a screen reader hears its label and value. */
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  format = String,
  className,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
  className?: string;
}) {
  const id = useId();
  const fraction = trackFraction(value, min, max);
  return (
    <div className={cx("flex min-w-44 flex-1 items-center gap-3", className)}>
      <label htmlFor={id} className="shrink-0 text-xs text-fg-2">
        {label}
      </label>
      <input
        id={id}
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        style={{ "--fill": `${fraction * 100}%` } as CSSProperties}
        onChange={(event) => onChange(snapValue(event.currentTarget.valueAsNumber, min, max, step))}
      />
      <output htmlFor={id} className="w-12 shrink-0 text-right font-mono text-2xs text-fg-3 tabular-nums">
        {format(value)}
      </output>
    </div>
  );
}

/* An on and off switch with its label. The knob slides on the smooth
   spring's curve in CSS; a press anywhere on the row flips it. */
export function Toggle({
  label,
  checked,
  onChange,
  className,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cx("toggle group hit-area inline-flex cursor-pointer items-center gap-2.5 rounded-pill text-xs text-fg-2", className)}
    >
      <span className="toggle-track" aria-hidden>
        <span className="toggle-knob" />
      </span>
      {label}
    </button>
  );
}

/* The pill's slide: the smooth spring, quicker, so a choice lands as
   fast as the click that made it. */
const SLIDE = { ...SPRING.smooth, visualDuration: 0.18 };

export type SegmentOption<T extends string> = { value: T; label: string };

/* One choice of a few, as a pill with a sliding highlight. A radio group
   to assistive tech: arrows move the choice, and only the chosen segment
   is a tab stop.

   The labels are drawn twice: a quiet layer underneath, and a bright copy
   on top that is clipped to the pill. The pill and the clip ride the same
   two values (its left edge and width), so as the pill slides, the text
   brightens exactly where the pill covers it instead of swapping colour
   all at once. Until the segments are measured (the prerendered page,
   the first frame), the chosen segment draws its own pill and bright
   label, so nothing shifts when the sliding layer takes over. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
  className,
}: {
  label: string;
  /* The label is only read out, for a switch whose choices say it all. */
  hideLabel?: boolean;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}) {
  const group = useId();
  const track = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const left = useMotionValue(0);
  const width = useMotionValue(0);
  const total = useMotionValue(0);
  const [measured, setMeasured] = useState(false);
  const clipPath = useTransform(
    () => `inset(0px ${Math.max(0, total.get() - left.get() - width.get())}px 0px ${left.get()}px round 9999px)`,
  );
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  /* Lands the pill on the chosen segment: at once the first time and on
     a resize, on the smooth spring when the choice changes. */
  const place = useCallback(
    (instant: boolean) => {
      const button = buttons.current[selectedIndex];
      const box = track.current;
      if (!button || !box) return;
      total.set(box.offsetWidth);
      const to = { left: button.offsetLeft, width: button.offsetWidth };
      if (instant) {
        left.set(to.left);
        width.set(to.width);
      } else {
        animate(left, to.left, SLIDE);
        animate(width, to.width, SLIDE);
      }
    },
    [selectedIndex, left, width, total],
  );

  const placedOnce = useRef(false);
  useLayoutEffect(() => {
    place(!placedOnce.current);
    placedOnce.current = true;
    setMeasured(true);
  }, [place]);

  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const resize = new ResizeObserver(() => place(true));
    resize.observe(box);
    void document.fonts?.ready.then(() => place(true));
    return () => resize.disconnect();
  }, [place]);

  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const jump = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : undefined;
    if (step === undefined && jump === undefined) return;
    event.preventDefault();
    const next = jump ?? (index + (step ?? 0) + options.length) % options.length;
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    buttons.current[next]?.focus();
  }

  const segment = "h-6 rounded-pill px-2.5 text-xs whitespace-nowrap";

  return (
    <div className={cx("flex items-center gap-3", className)}>
      <span id={`${group}-label`} className={hideLabel ? "sr-only" : "shrink-0 text-xs text-fg-2"}>
        {label}
      </span>
      <div className="rounded-pill bg-bg-2 p-0.5 shadow-hairline">
        <div ref={track} role="radiogroup" aria-labelledby={`${group}-label`} className="relative isolate flex">
          {measured ? (
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-0 -z-10 rounded-pill bg-bg-1"
              style={{ x: left, width }}
            />
          ) : null}
          {options.map((option, index) => {
            const selected = index === selectedIndex;
            return (
              <button
                key={option.value}
                ref={(element) => {
                  buttons.current[index] = element;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => onChange(option.value)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cx(
                  segment,
                  "hit-area relative cursor-pointer text-fg-2 transition-colors duration-(--duration-move) ease-out",
                  !selected && "hovered:text-fg-3",
                  selected && !measured && "bg-bg-1 text-fg-4",
                )}
              >
                {option.label}
              </button>
            );
          })}
          {measured ? (
            /* The bright copy: it ignores the pointer, so every press
               reaches the real segment under it. */
            <motion.span aria-hidden className="pointer-events-none absolute inset-0 flex" style={{ clipPath }}>
              {options.map((option) => (
                <span key={option.value} className={cx(segment, "flex items-center text-fg-4")}>
                  {option.label}
                </span>
              ))}
            </motion.span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
