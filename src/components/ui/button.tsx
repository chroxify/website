import type { ButtonHTMLAttributes } from "react";
import { cx } from "@/lib/cx";
import { Anchor, type AnchorProps } from "./anchor";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "list";
export type ButtonSize = "sm" | "md" | "icon";

/* Every button is a pill. Its fill and edge live on ::before, so a press
   draws only the background in, by the fixed --press-inset, while the
   label stays exactly where it is. As in Shinsa, the press lands in the
   frame it happens: the inset and the pressed fill have no transition, so
   it reads as a crisp, small give rather than a slow squash. Only hover
   eases the fill and edge. */
const base =
  "relative isolate inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-pill font-medium " +
  "transition-colors duration-(--duration-state) ease-out " +
  "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:content-[''] " +
  "before:transition-[background-color,box-shadow] before:duration-(--duration-state) before:ease-out " +
  "pressed:before:inset-x-(--press-inset-x) pressed:before:inset-y-(--press-inset-y) " +
  "disabled:cursor-not-allowed disabled:text-fg-1 disabled:before:bg-bg-2 disabled:before:shadow-none " +
  "aria-disabled:pointer-events-none aria-disabled:text-fg-1 aria-disabled:before:bg-bg-2 aria-disabled:before:shadow-none";

const variants: Record<ButtonVariant, string> = {
  primary: "text-primary-foreground before:bg-primary-4 before:shadow-control hovered:before:bg-primary-5",
  /* No border at rest: the edge appears with the hover fill, the same
     fill and edge a linked card takes. */
  secondary:
    "text-fg-4 before:bg-bg-2 before:shadow-[inset_0_0_0_1px_transparent] " +
    "hovered:before:bg-(--hover-fill) hovered:before:shadow-hover",
  ghost: "text-fg-3 hovered:text-fg-4 hovered:before:bg-bg-a2",
  /* A ghost button inside a HoverHighlight: it draws no fill of its own,
     because the list's one surface is its fill. That surface slides from
     button to button and draws in on a press, so the glyph never moves.
     Mark it `data-highlight-item`. */
  list: "text-fg-2 hovered:text-fg-4 data-highlighted:text-fg-4",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-6 px-2.5 text-xs",
  md: "h-8 px-3.5 text-sm",
  /* A square for one glyph. */
  icon: "size-7 text-sm",
};

export function buttonClass({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string {
  return cx(base, variants[variant], sizes[size], className);
}

type Style = { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant, size, className, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & Style) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />;
}

/* A link drawn as a button, for an action that goes somewhere. */
export function ButtonLink({ variant, size, className, ...props }: AnchorProps & Style) {
  return <Anchor className={buttonClass({ variant, size, className })} {...props} />;
}
