/* Berlin's wall-clock time, read with Intl so daylight saving comes from
   the browser's own time zone data, never from a rule written here. */

export const BERLIN = "Europe/Berlin";

export type ClockParts = {
  hours: string;
  minutes: string;
  seconds: string;
  /* CET in winter, CEST in summer. */
  zone: string;
};

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BERLIN,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZoneName: "shortOffset",
});

/* "GMT+1" → CET, "GMT+2" → CEST. Any other offset (a browser with odd
   zone data) is shown as it came, so the clock never lies about it. */
export function zoneLabel(offset: string): string {
  if (offset === "GMT+1") return "CET";
  if (offset === "GMT+2") return "CEST";
  return offset;
}

export function berlinTime(date: Date): ClockParts {
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) parts[part.type] = part.value;
  return {
    /* h23 still prints "24" at midnight in some engines; midnight is 00. */
    hours: parts.hour === "24" ? "00" : (parts.hour ?? "00"),
    minutes: parts.minute ?? "00",
    seconds: parts.second ?? "00",
    zone: zoneLabel(parts.timeZoneName ?? ""),
  };
}

/* How long to wait so the next tick lands just after the second turns
   over, not drifting a little later each time. The few milliseconds of
   slack keep a timer that fires early from reading the old second. */
export function msToNextSecond(now: number, slack = 5): number {
  return 1000 - (now % 1000) + slack;
}

/* The same clock in another zone (the visitor's own, for the footer's
   clock egg), labelled with the zone's short name ("EST", "GMT+9"). */
export function timeIn(date: Date, timeZone: string): ClockParts {
  const parts: Record<string, string> = {};
  const local = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  });
  for (const part of local.formatToParts(date)) parts[part.type] = part.value;
  return {
    hours: parts.hour === "24" ? "00" : (parts.hour ?? "00"),
    minutes: parts.minute ?? "00",
    seconds: parts.second ?? "00",
    zone: parts.timeZoneName ?? "",
  };
}

/* The reader's own time zone, or Berlin's when the browser will not say. */
export function ownZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || BERLIN;
  } catch {
    return BERLIN;
  }
}
