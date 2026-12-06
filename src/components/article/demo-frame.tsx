import { type ReactNode, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { cx } from "@/lib/cx";

/* The frame a live demo runs in: a card with an inset stage on a faint
   dot grid, the stage's own controls and an optional replay button in its
   top right corner, the controls that drive it underneath, and a caption
   below the card. Inside a post it breaks out of long-form text, so what
   it holds keeps its own spacing. */
export function DemoFrame({
  caption,
  controls,
  corner,
  replay = false,
  height = 280,
  fill = false,
  stageClassName,
  className,
  children,
}: {
  caption?: ReactNode;
  controls?: ReactNode;
  /* A control that belongs to the stage itself, such as a direction
     switch: it stands in the stage's top right corner. */
  corner?: ReactNode;
  /* Show a replay button; it remounts the demo, so anything that plays
     on mount plays again. */
  replay?: boolean;
  /* The stage's least height in pixels; a taller demo grows it. */
  height?: number;
  /* The demo fills the stage's width (a grid, a ramp, a canvas) instead
     of sitting centred in it. */
  fill?: boolean;
  stageClassName?: string;
  className?: string;
  children: ReactNode;
}) {
  const [run, setRun] = useState(0);
  return (
    <figure className={cx("demo-frame not-prose flex flex-col gap-3", className)}>
      <div className="flex flex-col gap-(--surface-inset) rounded-surface bg-bg-1 p-(--surface-inset) shadow-hairline corner-squircle">
        <div
          className={cx(
            "demo-stage relative overflow-hidden rounded-nested bg-bg-2 shadow-hairline corner-squircle",
            fill ? cx("flex flex-col p-3", (replay || corner != null) && "pt-11") : "flex items-center justify-center p-6",
            stageClassName,
          )}
          style={{ minHeight: height }}
        >
          {replay || corner ? (
            /* The replay button is `relative` for its press layer, so a
               wrapper places the corner's controls. */
            <span className="absolute top-2 right-2 z-10 flex items-center gap-1">
              {corner}
              {replay ? (
                <Button variant="ghost" size="icon" aria-label="Replay" onClick={() => setRun((count) => count + 1)}>
                  <Icon name="IconArrowRotateCounterClockwise" />
                </Button>
              ) : null}
            </span>
          ) : null}
          <div key={run} className="contents">
            {children}
          </div>
        </div>
        {controls ? <div className="px-2 pt-1 pb-2">{controls}</div> : null}
      </div>
      {caption ? <figcaption className="px-1 text-xs text-fg-2 text-pretty">{caption}</figcaption> : null}
    </figure>
  );
}

/* Words that name the hand doing it: "click" for a mouse, "tap" for a
   finger. Both are in the page; CSS shows the one for this screen (the
   `touch` variant), so the prerendered caption is right before it
   hydrates and nothing reflows. */
export function ByPointer({ mouse, touch }: { mouse: ReactNode; touch: ReactNode }) {
  return (
    <>
      <span className="touch:hidden">{mouse}</span>
      <span className="hidden touch:inline">{touch}</span>
    </>
  );
}
