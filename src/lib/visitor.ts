/* The last visitor, as the Worker's /api/visit answers it, and the line
   the footer draws from it. */
export type Visitor = {
  city: string;
  /* ISO 3166 country code, as Cloudflare gives it ("DE"). */
  country: string;
  /* How many visits there have been, this one's included. */
  visits: number;
};

/* 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st, 101st, 111th. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n.toLocaleString("en-US")}${suffix}`;
}

/* A country code as its English name, or the code itself when it is not
   one ("XX", "T1" for Tor). */
export function countryName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

const known = (value: string | undefined) => (value && value !== "Unknown" ? value : undefined);

/* "Last visitor from Berlin, Germany, the 12,345th". The place keeps what
   is known of it; with neither city nor country it is left out. */
export function visitorLine(visitor: Visitor): string {
  const place = [known(visitor.city), known(visitor.country) && countryName(visitor.country)].filter(Boolean).join(", ");
  const count = `the ${ordinal(visitor.visits)}`;
  return place ? `Last visitor from ${place}, ${count}` : `Last visitor was ${count}`;
}

/* Reads the Worker's answer; anything else (no key set, an error page)
   is no visitor, and the footer keeps its plain place line. */
export function parseVisitor(body: unknown): Visitor | null {
  if (!body || typeof body !== "object") return null;
  const v = (body as { visitor?: unknown }).visitor;
  if (!v || typeof v !== "object") return null;
  const { city, country, visits } = v as Record<string, unknown>;
  if (typeof visits !== "number" || !Number.isFinite(visits) || visits < 1) return null;
  return { city: typeof city === "string" ? city : "", country: typeof country === "string" ? country : "", visits };
}

/* Where this visitor is, as the Worker estimates it: a city and its
   coordinates. Only for the footer's map card; never stored. */
export type Here = { city: string; lon: number; lat: number };

export function parseHere(body: unknown): Here | null {
  if (!body || typeof body !== "object") return null;
  const v = (body as { you?: unknown }).you;
  if (!v || typeof v !== "object") return null;
  const { city, lon, lat } = v as Record<string, unknown>;
  if (typeof lon !== "number" || typeof lat !== "number" || !Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { city: typeof city === "string" ? city : "", lon, lat };
}

/* "?you=40.71,-74.01" stands in for the Worker's estimate, to try the
   card where Cloudflare gives none (a local dev server). */
export function hereFromQuery(search: string): Here | null {
  const raw = new URLSearchParams(search).get("you");
  if (!raw) return null;
  const [lat, lon] = raw.split(",").map(Number);
  return parseHere({ you: { city: "", lat, lon } });
}
