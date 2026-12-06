import { type CSSProperties, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { countsVisit } from "@/lib/embedded";
import { allFound, eggsFor, leaveEggs, openEggs, useFoundEggs, useTouchDevice } from "@/lib/eggs";
import { type Here, hereFromQuery, parseHere, parseVisitor, type Visitor, visitorLine } from "@/lib/visitor";
import { Clock } from "./clock";

/* Quiet meta under the page: where I am and my time on the left, as one
   element, and who came by last on the right, as the old site had it.

   Easter eggs: hovering the clock opens a card with the reader's own time
   and a world map with a pin on them and one on Berlin (clock.tsx). Once
   an egg is found, a small counter sits at the far right; it opens the
   list of them, as a popover over it. */
export function Footer({ columnClass }: { columnClass: string }) {
  const { visitor, you } = useVisit();
  const eggs = useFoundEggs();
  const touch = useTouchDevice();
  const here = eggsFor(touch);
  const count = here.filter((egg) => eggs.includes(egg.id)).length;
  const done = allFound(eggs, touch);
  /* Resting on the counter opens the list after the same short pause as a
     bio link's card; a click pins it open. */
  const hover = useRef(0);
  useEffect(() => () => window.clearTimeout(hover.current), []);
  return (
    <footer className="mt-(--space-footer) pb-(--footer-inset-bottom)">
      <div className={cx(columnClass, "flex items-baseline justify-between gap-4 text-xs text-fg-2")}>
        <Clock you={you} />
        <span className="flex min-w-0 items-baseline gap-3">
          <Whereabouts visitor={visitor} />
          {eggs.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                window.clearTimeout(hover.current);
                openEggs("pinned");
              }}
              onPointerEnter={(event) => {
                if (event.pointerType !== "mouse") return;
                window.clearTimeout(hover.current);
                hover.current = window.setTimeout(() => openEggs("hover"), 180);
              }}
              onPointerLeave={(event) => {
                if (event.pointerType !== "mouse") return;
                window.clearTimeout(hover.current);
                leaveEggs();
              }}
              className="egg-counter hit-area shrink-0"
              data-egg-anchor=""
              data-complete={done || undefined}
              title={done ? "Every Easter egg found" : "Easter eggs found"}
              aria-label={`Easter eggs: ${count} of ${here.length} found`}
            >
              <span aria-hidden className="egg-shape" style={{ "--done": count / here.length } as CSSProperties} />
              <span className="tabular-nums">
                {count}/{here.length}
              </span>
            </button>
          ) : null}
        </span>
      </div>
    </footer>
  );
}

/* Who came by last, fading in once it is known; nothing until then (the
   place now sits with the clock on the left). */
function Whereabouts({ visitor }: { visitor: Visitor | null }) {
  return (
    <span
      aria-hidden={!visitor}
      className={cx("min-w-0 truncate text-right transition-opacity duration-(--duration-move) ease-out", !visitor && "opacity-0")}
    >
      {visitor ? visitorLine(visitor) : null}
    </span>
  );
}

/* Counts this visit once per page load and reads who came before, and
   roughly where this reader is. A page shown on the 404 TV is not a visit:
   it neither posts nor reads, so it never logs a visit, replaces the last
   visitor or spends the rate limit (lib/embedded.ts). */
function useVisit(): { visitor: Visitor | null; you: Here | null } {
  const [state, setState] = useState<{ visitor: Visitor | null; you: Here | null }>({ visitor: null, you: null });
  useEffect(() => {
    const controller = new AbortController();
    const fromQuery = hereFromQuery(window.location.search);
    if (fromQuery) setState((current) => ({ ...current, you: fromQuery }));
    if (!countsVisit()) return () => controller.abort();
    fetch("/api/visit", { method: "POST", headers: { "x-visit": "1" }, signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => setState({ visitor: parseVisitor(body), you: fromQuery ?? parseHere(body) }))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  return state;
}
