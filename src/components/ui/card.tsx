import type { ButtonHTMLAttributes, HTMLAttributes } from "react";
import { cx } from "@/lib/cx";
import { Anchor, type AnchorProps } from "./anchor";

export type CardVariant = "outline" | "raised" | "muted";

/* A surface. Every card shares --radius-surface; what sits inside at
   --surface-inset (an image, a demo) takes --radius-nested through
   CardInset, so the two curves stay concentric. `padding="inset"` is for a
   card that is mostly such a frame. */
const variants: Record<CardVariant, string> = {
  outline: "bg-bg-1 shadow-hairline",
  raised: "bg-bg-1 shadow-raised",
  muted: "bg-bg-2",
};

export function cardClass({
  variant = "outline",
  padding = "content",
  className,
}: { variant?: CardVariant; padding?: "content" | "inset" | "none"; className?: string } = {}) {
  return cx(
    "relative flex flex-col rounded-surface corner-squircle",
    variants[variant],
    padding === "content" && "gap-2 p-5",
    padding === "inset" && "gap-(--surface-inset) p-(--surface-inset)",
    className,
  );
}

type Style = { variant?: CardVariant; padding?: "content" | "inset" | "none" };

export function Card({ variant, padding, className, ...props }: HTMLAttributes<HTMLDivElement> & Style) {
  return <div className={cardClass({ variant, padding, className })} {...props} />;
}

/* A card you can hover: it takes the hover fill and edge a secondary
   button takes, over --duration-move (a surface is bigger than a control,
   so it changes a little slower), and sinks a hair on press.
   The fill eases on --ease-surface, not --ease-out: a colour on the strong
   ease-out lands in its first few frames and reads as a snap, while
   anything moving with it (an arrow) still travels. Children that react
   with `group-hovered:` take `cardFollow` so they keep the same time. */
export const cardFollow = "duration-(--duration-move) ease-(--ease-surface)";

export const cardHover =
  "group cursor-pointer text-left transition-[background-color,box-shadow,scale] " +
  cardFollow +
  " hovered:bg-(--hover-fill) hovered:shadow-hover pressed:scale-[0.995]";

/* A card that is a link. */
export function CardLink({ variant, padding, className, ...props }: AnchorProps & Style) {
  return <Anchor className={cardClass({ variant, padding, className: cx(cardHover, className) })} {...props} />;
}

/* A card that is a button: a demo to replay, a choice to make. */
export function CardButton({
  variant,
  padding,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & Style) {
  return <button type={type} className={cardClass({ variant, padding, className: cx(cardHover, className) })} {...props} />;
}

export function CardInset({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx("relative overflow-hidden rounded-nested bg-bg-2 shadow-hairline corner-squircle", className)}
      {...props}
    />
  );
}
