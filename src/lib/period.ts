import type { Period } from "@/content/home";

/* "2024 – Now", "2021 – 2023", or one year when it started and ended in it.
   The dash is an en dash; the row sets the years in tabular figures. */
export function formatPeriod({ start, end }: Period): string {
  if (end === null) return `${start} – Now`;
  if (end === start) return String(start);
  return `${start} – ${end}`;
}

/* An ISO date (YYYY-MM-DD) as "Jul 2024". Read as UTC so a reader west of
   Greenwich never sees the month before. Anything else comes back as it was. */
const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export function formatPostDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return monthYear.format(date);
}

/* The year of an ISO date, for a case study's row and meta line: the day
   in its frontmatter only orders the list, so the page shows the year. */
export function yearOf(iso: string): string {
  return /^\d{4}-/.test(iso) ? iso.slice(0, 4) : iso;
}
