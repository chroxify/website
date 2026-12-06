import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Anchor, Icon } from "@/components/ui";
import type { Mark as MarkData } from "@/content/home";
import { cx } from "@/lib/cx";
import { hugWidth } from "@/lib/hug";
import { Mark } from "./mark";

/* The pieces every home list is made of. Rows sit inside their Section's
   HoverHighlight: one hover surface glides between them, so rows draw no
   fill and no hairline of their own. A row is compact: its mark sits
   10px from the surface's top and left edges alike. */

export function Rows({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <ul aria-label={label} className={cx("flex flex-col", className)}>
      {children}
    </ul>
  );
}

/* One row. With `linked`, a RowLink inside it stretches over the row so
   the whole row is one target; without, the row is plain and the surface
   never stops on it. */
export function RowItem({
  linked = true,
  dense = false,
  className,
  children,
}: {
  linked?: boolean;
  /* 6px above and below instead of 9, for the rows under a job (on a touch
     screen both are at least 44px tall, `.row-touch`); "card"
     is 7px, for a job's row, whose mark then sits as far from the top
     edge as from the side. */
  dense?: boolean | "card";
  className?: string;
  children: ReactNode;
}) {
  return (
    <li
      data-highlight-item={linked ? "" : undefined}
      className={cx("row group relative -mx-2.5 rounded-(--radius-nested) px-2.5", dense === "card" ? "py-[7px]" : dense ? "py-1.5 touch:row-touch" : "py-[0.5625rem] touch:row-touch", className)}
    >
      {children}
    </li>
  );
}

/* A row's 18px mark, centred on the first line of the row's title (a
   24px line box), so it lines up with the name however the row wraps. */
export function RowMark({ mark, name }: { mark: MarkData; name: string }) {
  return (
    <span className="flex h-6 items-center">
      <Mark mark={mark} name={name} />
    </span>
  );
}

/* The name of a row, as the link that covers it. */
export function RowLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <Anchor href={href} className={cx("row-link", className)}>
      {children}
    </Anchor>
  );
}

/* The arrow a highlighted row shows, at the row's end (RowArrow). It travels the way it points: ↗
   rises in from below-left for another site, → slides in from the left
   for a page here, both out of a faint blur, and while the row is
   pressed it pushes a step further on. */
export function NameArrow({ external = true, className }: { external?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cx("pointer-events-none inline-flex shrink-0 text-fg-3", className)}>
      <Icon
        name={external ? "IconArrowUpRight" : "IconArrowRight"}
        className={cx(
          "opacity-0 blur-[2px] transition-[translate,opacity,filter] duration-(--duration-move) ease-(--ease-emphasized)",
          external ? "-translate-x-1 translate-y-1" : "-translate-x-1.5",
          "group-data-highlighted:translate-0 group-data-highlighted:opacity-100 group-data-highlighted:blur-none",
          external
            ? "group-data-highlighted:group-active:translate-x-0.5 group-data-highlighted:group-active:-translate-y-0.5"
            : "group-data-highlighted:group-active:translate-x-0.5",
        )}
      />
    </span>
  );
}

/* A row's name. With `arrow`, the arrow follows the name (a project
   tile); a list row leaves it out and ends on a RowArrow instead. */
export function RowName({
  href,
  external = true,
  arrow = false,
  wrap = false,
  className,
  children,
}: {
  href: string;
  external?: boolean;
  arrow?: boolean;
  /* Let a long name wrap instead of cutting it off (post titles). */
  wrap?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cx("inline-flex min-w-0 items-center gap-1", className)}>
      <span className={cx("min-w-0", wrap ? "text-pretty" : "truncate")}>
        <RowLink href={href}>{children}</RowLink>
      </span>
      {arrow ? <NameArrow external={external} /> : null}
    </span>
  );
}

/* The end of a list row, after its year. At rest it takes no room, so a
   list's years sit flush with the column's edge; when the row is
   highlighted (or `open`, as Mail is once copied) it eases open to 14px
   and the year steps aside for the arrow. Its negative margin cancels the
   row's gap while it is closed. */
export function EndSlot({ open = false, children }: { open?: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 justify-end self-center overflow-visible transition-[width,margin] duration-(--duration-move) ease-(--ease-emphasized)",
        open ? "ml-0 w-3.5" : "-ml-2 w-0 group-data-highlighted:ml-0 group-data-highlighted:w-3.5",
      )}
    >
      {children}
    </span>
  );
}

export function RowArrow({ external = true }: { external?: boolean }) {
  return (
    <EndSlot>
      <NameArrow external={external} />
    </EndSlot>
  );
}

/* The year or date at a row's end, quiet, in even figures, and always in
   the same place; it brightens a step when the row is highlighted. */
export function RowMeta({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cx(
        "shrink-0 text-sm text-fg-2 tabular-nums transition-colors duration-(--duration-state) group-data-highlighted:text-fg-3",
        className,
      )}
    >
      {children}
    </span>
  );
}

/* Dots from a name to its date. When the name before them wraps, its box
   is shrunk to its widest line (`hugWidth`), so the dots start where the
   first line breaks instead of at the edge of the space it wrapped in.
   Measured again when the row changes width and once the fonts land. */
export function Leader() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const leader = ref.current;
    const row = leader?.parentElement;
    if (!leader || !row || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      let name = leader.previousElementSibling as HTMLElement | null;
      while (name && name.getClientRects().length === 0) name = name.previousElementSibling as HTMLElement | null;
      if (!name) return;
      name.style.width = "";
      const range = document.createRange();
      range.selectNodeContents(name);
      const width = hugWidth(Array.from(range.getClientRects()));
      if (width !== null) name.style.width = `${width}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    let live = true;
    void document.fonts?.ready.then(() => live && fit());
    return () => {
      live = false;
      observer.disconnect();
    };
  }, []);
  return <span ref={ref} aria-hidden className="leader" />;
}

