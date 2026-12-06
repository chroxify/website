import { AnimatePresence, motion } from "motion/react";
import { Button, Icon } from "@/components/ui";
import { cx } from "@/lib/cx";
import { useCopy } from "@/lib/copy";
import { EASE } from "@/lib/motion";

/* The old glyph shrinks to half and blurs out while the new one grows in
   from half, a beat behind it, so the swap reads as one turning into the
   other rather than a cut. */
const ICON_SWAP = {
  initial: { opacity: 0, scale: 0.5, filter: "blur(4px)" },
  animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 0.26, delay: 0.05, ease: EASE.out } },
  exit: { opacity: 0, scale: 0.5, filter: "blur(4px)", transition: { duration: 0.2, ease: EASE.out } },
};

/* A quiet icon button that copies what `text()` returns. Once it has, the
   two squares turn into a green check, then back; nothing else moves. It
   sits as far from the block's top as from its right, with the block's
   radius less that inset, so the two corners stay concentric. A click never leaves the focus ring on it; Tab still
   does. Screen readers hear the outcome through a hidden live region. */
export function CopyButton({ text, label = "Copy", className }: { text: () => string; label?: string; className?: string }) {
  const { result, copy } = useCopy();
  const done = result === "copied";
  return (
    <span className={cx("flex items-center", className)}>
      <span aria-live="polite" className="sr-only">
        {done ? "Copied" : result === "failed" ? "Couldn't copy" : ""}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => copy(text())}
        className="hit-area size-6! rounded-(--code-button-radius)! text-fg-2 before:[corner-shape:superellipse(1.5)]"
      >
        <span className="relative grid size-3 place-items-center">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span key={done ? "done" : "copy"} {...ICON_SWAP} className="absolute">
              <Icon name={done ? "IconCheckmark1" : "IconSquareBehindSquare2"} className={done ? "copy-done" : undefined} />
            </motion.span>
          </AnimatePresence>
        </span>
      </Button>
    </span>
  );
}
