import { motion } from "motion/react";
import { useState } from "react";
import { DemoFrame } from "@/components/article";
import { cx } from "@/lib/cx";
import { EASE } from "@/lib/motion";
import { filterJoin } from "./logic";

const FILTERS = ["Playlists", "Albums", "Liked", "Artists", "Downloaded"] as const;

/* Half the gap between two pills: a joined fill reaches this far into
   the gap, so two joined fills meet in its middle. */
const HALF_GAP = 3;
/* A pill's cap: half its 32px height, so it eases to a square corner
   and back over the whole move instead of holding round until the end. */
const CAP = 16;
/* How far a joined fill laps over the next one. Earlier pills draw above
   later ones and their fills and edges are opaque, so the lap hides the
   anti-aliased ends where two fills meet instead of doubling them. */
const OVERLAP = 2;

/* One curve for everything that moves when two pills join: the reach
   into the gap, the corners, and in CSS the fills, edges and text. */
const JOIN = { duration: 0.32, ease: EASE.emphasized };

/* A row of filter pills where active neighbours melt into one run.
   Every pill keeps its place: the labels never move, so the row never
   shifts. Only each pill's fill changes, a layer behind its label that
   reaches into the gap toward an active neighbour and squares the corner
   on that side, so two fills close into one shape. The first pill of a
   run stays a whole pill, with a deeper fill and its full edge, on top;
   the pill after it reaches under its round end, as in the original, so
   you can always see which pill the run grew from. Earlier pills stack
   above later ones for that tuck. */
export function Filters() {
  /* It opens with a run of two, so the join is visible before any tap. */
  const [active, setActive] = useState<boolean[]>(() => FILTERS.map((_, index) => index === 1 || index === 2));
  return (
    <div className="flex gap-1.5">
      {FILTERS.map((name, index) => {
        const on = active[index] === true;
        const join = filterJoin(active, index);
        const underFirst = join.before && active[index - 2] !== true;
        const reachLeft = join.before ? (underFirst ? HALF_GAP * 2 + CAP : HALF_GAP) : 0;
        /* Reaching past the middle of the gap, the upper pill laps 2px
           over the one after it, so the two edges join with no seam. */
        const reachRight = join.after && !join.first ? HALF_GAP + OVERLAP : 0;
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            onClick={() => setActive((list) => list.map((value, at) => (at === index ? !value : value)))}
            style={{ zIndex: FILTERS.length - index }}
            className={cx(
              "group relative inline-flex h-8 cursor-pointer items-center px-3 text-sm select-none",
              "transition-colors duration-[320ms] ease-(--ease-emphasized)",
              "last:hidden sm:last:inline-flex",
              on ? "text-fg-4" : "text-fg-2 hover:text-fg-3",
            )}
          >
            <motion.span
              aria-hidden
              initial={false}
              animate={{
                left: -reachLeft,
                right: -reachRight,
                borderTopLeftRadius: join.before ? 0 : CAP,
                borderBottomLeftRadius: join.before ? 0 : CAP,
                borderTopRightRadius: reachRight > 0 ? 0 : CAP,
                borderBottomRightRadius: reachRight > 0 ? 0 : CAP,
              }}
              transition={JOIN}
              className={cx(
                "absolute inset-y-0 -z-10 border",
                "transition-[background-color,border-color] duration-[320ms] ease-(--ease-emphasized)",
                !on && "border-hairline bg-bg-1",
                on && !join.first && "border-bg-a3 bg-bg-3",
                join.first && "border-bg-a4 bg-bg-4",
                join.before && "border-l-0",
                reachRight > 0 && "border-r-0",
              )}
            />
            {name}
          </button>
        );
      })}
    </div>
  );
}

export function FiltersDemo() {
  return (
    <DemoFrame caption="Turn on filters next to each other.">
      <Filters />
    </DemoFrame>
  );
}
