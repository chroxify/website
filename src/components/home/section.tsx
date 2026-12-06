import type { ReactNode } from "react";
import { Anchor } from "@/components/ui";
import { HoverHighlight } from "@/components/ui/hover-highlight";
import { cx } from "@/lib/cx";

/* A part of the home page under a small quiet heading. The whole section
   is one HoverHighlight, so the hover surface glides from its rows up
   into the link at the heading's end and back, one surface for both.
   `aside` sits at the heading's right end: a count, or a SectionLink. */
export function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className="scroll-mt-24">
      <HoverHighlight className="flex flex-col gap-2">
        <div className="flex min-h-7 items-center justify-between gap-4">
          <h2 id={headingId} className="text-sm font-normal text-fg-2">
            {title}
          </h2>
          {aside ? <div className="flex items-center text-sm text-fg-2">{aside}</div> : null}
        </div>
        {children}
      </HoverHighlight>
    </section>
  );
}

/* The link at a heading's end ("All writing"). A highlight item like any
   row: the section's surface slides onto it as a pill, its text
   brightens, and a press draws the surface in. No arrow: it reads as a
   quiet label, and its right edge lines its text up with the rows'
   dates. */
export function SectionLink({ href, children }: { href: string; children: string }) {
  return (
    <Anchor
      href={href}
      data-highlight-item=""
      className={cx(
        "hit-area -mr-2.5 inline-flex items-center rounded-pill px-2.5 py-1 text-sm text-fg-2 select-none",
        "transition-colors duration-(--duration-state) ease-out data-highlighted:text-fg-4",
      )}
    >
      {children}
    </Anchor>
  );
}

/* The count beside a heading, quiet and in even figures. Its padded
   digits are drawn for the eye; a reader hears "14 projects". Quiet is
   fg-2, the faintest tone that still reads at 4.5:1 in either theme. */
export function Count({ value, label }: { value: number; label: string }) {
  return (
    <span className="text-fg-2 tabular-nums">
      <span aria-hidden>{String(value).padStart(2, "0")}</span>
      <span className="sr-only">
        {value} {label}
      </span>
    </span>
  );
}
