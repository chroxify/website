import { LayoutGroup, motion } from "motion/react";
import { type MouseEvent, useEffect, useId, useRef, useState } from "react";
import type { Heading } from "@/content/rehype-headings";
import { cx } from "@/lib/cx";
import { EASE } from "@/lib/motion";
import { activeSection, followPin, landPin, readingLine, type SectionPin, startPin } from "./logic";

/* The dot and the entry's colour change on one curve and one duration
   (.article-index-link in global.css), so the dot never lands before
   its name has brightened. */
const MARK = { duration: 0.3, ease: EASE.emphasized };

/* The section index beside an article: its h2 and h3 headings, the one
   the reader is in brighter, with a small blue dot just past its name (outside the
   box the name truncates in) that travels from entry to entry as the page scrolls. On a wide screen it sits in the left
   gutter and sticks as the page scrolls; on a narrow one it is not drawn,
   since the headings themselves are the index there. */
export function SectionIndex({ headings }: { headings: Heading[] }) {
  const { active, pin } = useActiveSection(headings);
  return (
    <nav aria-label="On this page" className="article-index">
      <SectionIndexList
        headings={headings}
        active={active}
        onSelect={(id, event) => {
          if (scrollToSection(id, event)) pin(id);
        }}
      />
    </nav>
  );
}

/* The list alone, so /design can show it in a frame with any section
   marked. */
export function SectionIndexList({
  headings,
  active,
  onSelect,
}: {
  headings: Heading[];
  active: string | null;
  onSelect?: (id: string, event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const group = useId();
  return (
    <LayoutGroup id={group}>
      <ol className="flex flex-col">
        {headings.map((heading) => {
          const current = heading.id === active;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                data-active={current ? "" : undefined}
                data-depth={heading.depth}
                aria-current={current ? "location" : undefined}
                /* A click scrolls; it should not leave a ring behind. Tab
                   still draws one. */
                onMouseDown={(event) => event.preventDefault()}
                onClick={onSelect ? (event) => onSelect(heading.id, event) : undefined}
                className={cx("article-index-link", heading.depth === 3 && "pl-3")}
              >
                {/* The dot hangs past the name, outside the box the name
                   truncates in, so it never takes room from the text. */}
                <span className="article-index-name">
                  <span className="truncate">{heading.label ?? heading.title}</span>
                  {current ? (
                    <motion.span
                      layoutId="article-index-dot"
                      transition={MARK}
                      aria-hidden
                      className="article-index-dot"
                    />
                  ) : null}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </LayoutGroup>
  );
}

/* Scrolls to a section without the jump, unless the reader asked for
   less motion, and puts its #id in the address so it can be shared. */
function scrollToSection(id: string, event: MouseEvent<HTMLAnchorElement>): boolean {
  const target = document.getElementById(id);
  if (!target) return false;
  event.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(history.state, "", `#${id}`);
  return true;
}

/* The section in view, read from where each heading sits, once a frame
   at most however fast the page scrolls. The line a heading must cross
   sits just under where a jump to it lands (the page's scroll padding),
   so a heading the index scrolled to is current the moment it arrives.
   A click also pins its entry while the page glides there, so the dot
   goes straight to it instead of stepping through the sections passed on
   the way. Every scroll is checked against the pin (followPin in
   logic.ts): only the click's own glide keeps it, so any scroll by the
   reader, a dragged scrollbar included, releases it. */
function useActiveSection(headings: Heading[]) {
  const [measured, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const pinRef = useRef<SectionPin | null>(null);

  const pin = (id: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    const root = document.documentElement;
    const padding = Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const max = root.scrollHeight - window.innerHeight;
    const wanted = window.scrollY + element.getBoundingClientRect().top - padding;
    const target = Math.max(0, Math.min(max, wanted));
    pinRef.current = startPin(id, window.scrollY, target);
    setPinned(id);
  };

  useEffect(() => {
    const follow = () => {
      if (!pinRef.current) return;
      pinRef.current = followPin(pinRef.current, window.scrollY);
      if (!pinRef.current) setPinned(null);
    };
    const land = () => {
      if (pinRef.current) pinRef.current = landPin(pinRef.current, window.scrollY);
    };
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("scrollend", land);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("scrollend", land);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const sections = headings.flatMap((heading) => {
        const element = document.getElementById(heading.id);
        return element ? [{ id: heading.id, top: element.getBoundingClientRect().top }] : [];
      });
      const root = document.documentElement;
      const atBottom = window.innerHeight + window.scrollY >= root.scrollHeight - 2;
      const padding = Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      setActive(activeSection(sections, readingLine(padding), { y: window.scrollY, atBottom }));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [headings]);
  return { active: pinned ?? measured, pin };
}
