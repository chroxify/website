import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useHydrated } from "@/lib/hydrated";
import { BERLIN, berlinTime, msToNextSecond, ownZone, timeIn } from "@/lib/clock";
import { found, isNight } from "@/lib/eggs";
import { distanceKm, distanceLine, framing, youLine } from "@/lib/place";
import { useTapCard } from "@/lib/tap-card";
import { isTouch } from "@/lib/touch";
import type { Here } from "@/lib/visitor";

/* Decoration never breaks the footer: if the map's chunk fails, the card
   keeps its words. */
const PlaceMap = lazy(() => import("@/components/home/place-map").catch(() => ({ default: () => null })));
const BERLIN_LONLAT: readonly [number, number] = [13.405, 52.52];
const PLACE = "Berlin, Germany";

/* Berlin's time to the second. Each part is a NumberFlow, so a digit
   that changes rolls to its next value while the rest stay still; the
   first time drawn never animates, so a reload shows the clock at rest.
   It ticks just after each second turns, stops while the tab is hidden and
   catches up the moment it is seen again. NumberFlow follows the reader's
   reduced-motion setting by itself.

   Two Easter eggs: hovering it (or focusing it, or tapping it on a phone) opens a card with the
   reader's own time and a world map with a pin on them and one on Berlin,
   and how far apart we are; late at night in Berlin a small moon says I
   am asleep. `you` is where the Worker thinks the reader is, when it
   knows. */
export function Clock({ you = null }: { you?: Here | null }) {
  /* The prerendered page was written at build time, so its time would be
     wrong and would not match the first client render: until the page
     hydrates, an invisible stand-in holds the clock's width. */
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      <span className="inline-flex items-baseline gap-2">
        <span>{PLACE}</span>
        <span aria-hidden className="clock invisible inline-flex items-baseline gap-1.5 tabular-nums">
          00:00:00 <span>CET</span>
        </span>
      </span>
    );
  }
  return <LiveClock you={you} />;
}

function LiveClock({ you }: { you: Here | null }) {
  const now = useNow();
  const [armed, setArmed] = useState(false);
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(0);
  const { hours, minutes, seconds, zone } = berlinTime(now);
  const here = ownZone();
  /* In Berlin's own zone the card says CET, like the clock, not GMT+1. */
  const yours = here === BERLIN ? berlinTime(now) : timeIn(now, here);
  /* `?night` tries the late-night look at any hour (for checking it). */
  const night = isNight(Number(hours)) || new URLSearchParams(window.location.search).has("night");
  const km = you ? Math.round(distanceKm(BERLIN_LONLAT, [you.lon, you.lat])) : null;

  const root = useRef<HTMLSpanElement>(null);
  const isOpen = useRef(false);

  const show = useCallback(() => {
    setArmed(true);
    if (!isOpen.current) setOpenedAt(performance.now());
    isOpen.current = true;
    setOpen(true);
    found("clock");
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

  useEffect(() => {
    if (night) found("asleep");
  }, [night]);

  return (
    <span className="inline-flex items-baseline gap-2">
      <span
        ref={root}
        className="preview preview-up clock-place"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") show();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") hide();
        }}
        /* The keyboard opens it on focus; on touch the tap card is in
           charge, as a finger on the map takes focus off the clock. */
        onFocus={() => {
          if (!isTouch()) show();
        }}
        onBlur={(event) => {
          if (isTouch() || event.currentTarget.contains(event.relatedTarget)) return;
          hide();
        }}
      >
        <span tabIndex={0} className="clock-target hit-area inline-flex items-baseline gap-2 rounded-[0.25rem]">
          <span>{PLACE}</span>
          {night ? (
            <span className="clock-moon -mr-0.5">
              <span aria-hidden>{"\u263E"}</span>
              <span className="sr-only">It is late in Berlin. I am probably asleep.</span>
            </span>
          ) : null}
          <time dateTime={now.toISOString()} className="clock inline-flex items-baseline gap-1.5 tabular-nums">
            <span className="sr-only">
              {hours}:{minutes} {zone} in Berlin
            </span>
            <span aria-hidden className="inline-flex items-baseline">
              <NumberFlowGroup>
                <Part value={hours} />
                <span className="clock-colon">:</span>
                <Part value={minutes} />
                <span className="clock-colon">:</span>
                <Part value={seconds} />
              </NumberFlowGroup>
            </span>
            <span aria-hidden className="clock-zone">
              {zone}
            </span>
          </time>
        </span>
        <span aria-hidden className="preview-card">
          <span className="block w-72 rounded-[1.125rem] bg-bg-1 p-1.5 text-left text-sm leading-normal font-normal whitespace-normal text-fg-2 shadow-raised">
            <span className="place-map relative block aspect-2/1 w-full overflow-hidden rounded-[0.75rem] bg-bg-2">
              {armed ? (
                <Suspense fallback={null}>
                  <PlaceMap
                    open={open}
                    openedAt={openedAt}
                    focus={null}
                    frame={you ? framing(BERLIN_LONLAT, [you.lon, you.lat]) : undefined}
                    pin2={you ? [you.lon, you.lat] : undefined}
                  />
                </Suspense>
              ) : null}
            </span>
            {/* The two lines sit as close as my name and "Design Engineer"
                at the top of the home page: 3px between their letters. */}
            <span className="flex flex-col px-2 pt-2 pb-1.5">
              <span className="flex items-baseline gap-2 leading-[18px]">
                <span className="font-medium text-fg-4">{youLine(you, here)}</span>
                <span className="ml-auto text-fg-4 tabular-nums">
                  {yours.hours}:{yours.minutes} <span className="text-fg-1">{yours.zone}</span>
                </span>
              </span>
              <span className="flex items-baseline gap-2 text-xs leading-[17px]">
                <span>Me, in Berlin</span>
                <span className="ml-auto text-fg-2 tabular-nums">
                  {distanceLine(km) ?? `${hours}:${minutes} ${zone}`}
                </span>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}

const TWO_DIGITS = { minimumIntegerDigits: 2, useGrouping: false } as const;

function Part({ value }: { value: string }) {
  return (
    <NumberFlow
      value={Number(value)}
      format={TWO_DIGITS}
      trend={0}
      willChange
      transformTiming={{ duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}
      spinTiming={{ duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}
      opacityTiming={{ duration: 200, easing: "ease-out" }}
    />
  );
}

/* The current time, renewed once a second while the page is visible. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: number | undefined;

    const tick = () => {
      const date = new Date();
      setNow(date);
      timer = window.setTimeout(tick, msToNextSecond(date.getTime()));
    };
    const stop = () => window.clearTimeout(timer);
    const onVisibility = () => {
      stop();
      if (document.visibilityState === "visible") tick();
    };

    if (document.visibilityState === "visible") timer = window.setTimeout(tick, msToNextSecond(Date.now()));
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return now;
}

