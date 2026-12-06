import { type CSSProperties, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Controls, DemoFrame, Slider, Toggle } from "@/components/article";
import { Avatar } from "@/components/home/avatar";
import { Button } from "@/components/ui";
import { WEAR_STEPS, wornMask } from "@/lib/photo";

/* The live demos in "The detail pass". Each drives the same pieces the
   site is made of, so the post can't drift from the page. */

/* The worn photo at any step: the same mask and CSS as the real one. */
export function WearDemo() {
  const [step, setStep] = useState(4);
  const wear = step / WEAR_STEPS;
  const style = useMemo(
    () => (wear > 0 ? ({ "--wear": wear, "--worn-mask": wornMask(wear) } as CSSProperties) : undefined),
    [wear],
  );
  return (
    <DemoFrame
      caption="Three clicks wave, and every click after that wears the print a step further: sepia, stains, a crease and a torn edge from a seeded outline, so the same wear always tears the same way."
      controls={
        <Controls>
          <Slider
            label="Clicks"
            value={step}
            min={0}
            max={WEAR_STEPS}
            onChange={setStep}
            format={(value) => String(value + 3)}
          />
        </Controls>
      }
    >
      <span className="photo" data-worn={wear > 0 || undefined} style={style}>
        <Avatar size={128} />
        <span aria-hidden className="avatar-age" />
      </span>
    </DemoFrame>
  );
}

/* A page transition, slowed down: the old page fades, the new one rises,
   and the header never moves. */
export function TransitionDemo() {
  const [page, setPage] = useState(0);
  const [slow, setSlow] = useState(true);
  const pages = ["Home", "Writing", "A post"];
  const go = () => {
    const next = (page + 1) % pages.length;
    const doc = document as Document & { startViewTransition?: (update: () => void) => unknown };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || reduced) {
      setPage(next);
      return;
    }
    const root = document.documentElement;
    root.dataset.vtDemo = slow ? "slow" : "on";
    const transition = doc.startViewTransition(() => flushSync(() => setPage(next))) as { finished: Promise<void> };
    transition.finished.finally(() => delete root.dataset.vtDemo);
  };
  return (
    <DemoFrame
      caption="The same transition the site runs between pages, on a tiny page. Only the content takes part; the header has its own name, so it holds still while everything under it changes."
      controls={
        <Controls>
          <Button variant="secondary" onClick={go}>
            Go to {pages[(page + 1) % pages.length]}
          </Button>
          <Toggle label="Slow motion" checked={slow} onChange={setSlow} />
        </Controls>
      }
    >
      <div className="flex w-64 flex-col gap-3 rounded-nested bg-bg-1 p-3 shadow-hairline corner-squircle">
        <div className="vt-demo-header flex items-center gap-2 text-2xs text-fg-3">
          <Avatar size={16} />
          Christo Todorov
        </div>
        <div className="vt-demo-page flex flex-col gap-1.5">
          <span className="text-xs text-fg-4">{pages[page]}</span>
          {Array.from({ length: 3 + page }, (_, index) => (
            <span key={index} className="h-1.5 rounded-pill bg-bg-3" style={{ width: `${90 - ((index * 17 + page * 23) % 40)}%` }} />
          ))}
        </div>
      </div>
    </DemoFrame>
  );
}
