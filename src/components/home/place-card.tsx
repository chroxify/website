import { lazy, Suspense, useCallback, useRef, useState } from "react";
import { BERLIN_LONLAT } from "@/components/shader/world-map";
import { found } from "@/lib/eggs";
import { formatLonLat, nextTilt } from "@/lib/place";
import { useTapCard } from "@/lib/tap-card";
import { isTouch } from "@/lib/touch";

/* Decoration never breaks the bio: if the map's chunk fails, the card
   shows its quiet fill and the words. */
const PlaceMap = lazy(() => import("./place-map").catch(() => ({ default: () => null })));

/* A place named in the bio ("Berlin, Germany"). On hover, keyboard focus
   or a tap a small card opens under it, the way a bio link's preview does (`.preview`
   in global.css): a flat dotted map that flies in from the whole world to
   the pin, and the place's coordinates. An Easter egg: the pretzel
   beside the name, clicked, turns the land into pretzels, a little more
   with every click. The words stay plain text; the card repeats them,
   so assistive tech skips it. Everything inside is a span: it lives inside
   a paragraph. The map itself can be dragged and zoomed. */
export function PlaceCard({ text }: { text: string; place: "berlin" }) {
  const [armed, setArmed] = useState(false);
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(0);
  const [pretzels, setPretzels] = useState(0);
  const [tilt, setTilt] = useState(0);

  const root = useRef<HTMLSpanElement>(null);
  const isOpen = useRef(false);

  const show = useCallback(() => {
    setArmed(true);
    if (!isOpen.current) setOpenedAt(performance.now());
    isOpen.current = true;
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    isOpen.current = false;
    setOpen(false);
  }, []);
  /* A phone has no hover: a tap opens the card (lib/tap-card.ts), and a
     second tap, a tap elsewhere or a scroll closes it. */
  useTapCard(
    root,
    useCallback((next: boolean) => (next ? show() : hide()), [show, hide]),
  );

  return (
    <span
      ref={root}
      className="preview place"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") show();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") hide();
      }}
      /* The keyboard opens it on focus. On touch a tap focuses it too, but
         there the tap card is in charge: a finger on the map moves focus
         off the words, which must not close the card under it. */
      onFocus={() => {
        if (!isTouch()) show();
      }}
      onBlur={(event) => {
        if (isTouch() || event.currentTarget.contains(event.relatedTarget)) return;
        hide();
      }}
    >
      <span tabIndex={0} className="place-name rounded-[0.25rem] text-fg-4">
        {text}
      </span>
      <span aria-hidden className="preview-card">
        <span className="block w-72 rounded-[1.125rem] bg-bg-1 p-1.5 text-left text-sm leading-normal font-normal whitespace-normal text-fg-2 shadow-raised">
          <span className="place-map relative block aspect-2/1 w-full overflow-hidden rounded-[0.75rem] bg-bg-2">
            {armed ? (
              <Suspense fallback={null}>
                <PlaceMap open={open} openedAt={openedAt} pretzels={pretzels} />
              </Suspense>
            ) : null}
          </span>
          <span className="flex items-baseline gap-2 px-2 pt-2.5 pb-1.5">
            <span className="font-medium text-fg-4">{text}</span>
            <span
              className="brezel"
              title="Brezel"
              onPointerDown={(event) => event.preventDefault()}
              style={{ rotate: `${tilt}deg` }}
              onClick={() => {
                found("brezel");
                setPretzels((count) => count + 1);
                setTilt(nextTilt);
              }}
            >
              {"\u{1F968}"}
            </span>
            <span className="ml-auto text-xs text-fg-2 tabular-nums">{formatLonLat(BERLIN_LONLAT)}</span>
          </span>
        </span>
      </span>
    </span>
  );
}
