import { type ReactNode, useEffect, useRef, useState } from "react";
import { DISSOLVE, Shader } from "@/components/shader";
import { DISSOLVE_IDLE, type Dissolve, dissolveProgress, dissolveTo } from "@/components/shader/core";
import { found } from "@/lib/eggs";
import { slowHeld } from "@/lib/slow";

/* How long one still takes to dissolve into the next: a touch longer than
   the card's own 200ms movement, so the grain has time to read. */
export const DISSOLVE_MS = 440;
/* An Easter egg: hold Shift (or rest a second finger while a still
   peeks) while moving through the rows and each dissolve plays this many
   times slower, to watch the grain work. */
export const SLOW_FACTOR = 6;


/* The pointer card's stills drawn through a grain dissolve, in its own
   chunk: pointer-preview.tsx loads it on the first hover, and until it
   draws, the image stack under it crossfades as before. It runs only
   while a dissolve plays and holds the landed frame in between, so a card
   at rest costs nothing. Under reduced motion each still swaps at once. */
export default function PointerPreviewShader({
  active,
  sources,
  fit,
}: {
  /* The hovered still's key; null while the card is closed. */
  active: string | null;
  sources: ReadonlyMap<string, string>;
  fit: "contain" | "cover" | "cover-top";
}): ReactNode {
  const [dissolve, setDissolve] = useState<Dissolve>(DISSOLVE_IDLE);
  const [playing, setPlaying] = useState(false);
  const latest = useRef(dissolve);
  latest.current = dissolve;
  const length = useRef(DISSOLVE_MS);
  const reopen = useRef(true);
  const timer = useRef(0);

  useEffect(() => {
    /* Closed: keep the stills it showed, so the card fades out on them,
       and show the next one at once when it opens again. */
    if (active === null) {
      reopen.current = true;
      return;
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slow = slowHeld() && !reduced;
    const duration = reduced ? 0 : DISSOLVE_MS * (slow ? SLOW_FACTOR : 1);
    const from = reopen.current ? DISSOLVE_IDLE : latest.current;
    reopen.current = false;
    const next = dissolveTo(from, active, performance.now(), duration);
    if (next === latest.current) return;
    setDissolve(next);
    if (next.from === next.to || duration === 0) return;
    length.current = duration;
    if (slow && next.from !== null) found("slow");
    setPlaying(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPlaying(false), duration + 32);
  }, [active]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <Shader
      fragment={DISSOLVE}
      colors={[fit === "cover-top" ? "--bg-2" : "--bg-1"]}
      uniforms={{ u_fit: fit === "cover-top" ? 1 : fit === "cover" ? 2 : 0 }}
      frameUniforms={(now) => ({
        u_progress: dissolveProgress(latest.current.start, now, length.current),
      })}
      textures={{
        u_from: latest.current.from ? sources.get(latest.current.from) : null,
        u_to: latest.current.to ? sources.get(latest.current.to) : null,
      }}
      playing={playing}
      maxPixelRatio={2}
      fallback="transparent"
      className="pointer-preview-shader"
    />
  );
}
