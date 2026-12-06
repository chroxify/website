import type { ButtonHTMLAttributes, HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

export type ChipTone = "neutral" | "accent";

/* A small pill that labels something: a tag, a year, a status. Read-only
   chips are quiet; a chip with onClick is a toggle (a filter), and
   `selected` turns it blue. */
const base = "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill font-medium";

export type ChipSize = "xs" | "md";

/* xs is a status beside a title or a row's name (Draft, Sample): small
   enough to read as a note on the text, not a control. */
const sizes: Record<ChipSize, string> = {
  xs: "h-[18px] px-1.5 text-[11px] leading-none",
  md: "h-6 px-2.5 text-2xs",
};

const tones: Record<ChipTone, string> = {
  neutral: "bg-bg-2 text-fg-3 shadow-hairline",
  accent: "bg-primary-a1 text-primary-text shadow-[inset_0_0_0_1px_var(--primary-a2)]",
};

export function chipClass({
  tone = "neutral",
  size = "md",
  className,
}: { tone?: ChipTone; size?: ChipSize; className?: string } = {}) {
  return cx(base, sizes[size], tones[tone], className);
}

export function Chip({
  tone,
  size,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: ChipTone; size?: ChipSize }) {
  return <span className={chipClass({ tone, size, className })} {...props} />;
}

export function ChipToggle({
  selected = false,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={chipClass({
        tone: selected ? "accent" : "neutral",
        className: cx(
          "cursor-pointer select-none transition-[color,background-color,box-shadow,scale] duration-(--duration-state) ease-out",
          "pressed:scale-[0.96] disabled:pointer-events-none disabled:text-fg-1",
          selected ? "hovered:bg-primary-a2" : "hovered:bg-bg-3 hovered:text-fg-4",
          className,
        ),
      })}
      {...props}
    />
  );
}
