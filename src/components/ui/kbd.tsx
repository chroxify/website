import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

/* A key. A hairline cap with a slightly heavier bottom edge, so it reads as
   something you press; `pressed` sinks it onto that edge, for a demo that
   lights up while the key is held. */
export function Kbd({ pressed = false, className, ...props }: HTMLAttributes<HTMLElement> & { pressed?: boolean }) {
  return (
    <kbd
      data-pressed={pressed || undefined}
      className={cx(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-inline bg-bg-1 px-1 align-[0.1em]",
        "font-mono text-2xs leading-none text-fg-3 tabular-nums",
        "shadow-[inset_0_0_0_1px_var(--hairline),inset_0_-1px_0_var(--hairline-strong)]",
        "transition-[translate,box-shadow,color] duration-(--duration-state) ease-out",
        "data-pressed:translate-y-px data-pressed:text-fg-4 data-pressed:shadow-[inset_0_0_0_1px_var(--hairline-strong)]",
        className,
      )}
      {...props}
    />
  );
}
