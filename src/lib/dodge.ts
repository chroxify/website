/* An egg in my contact links: point at LinkedIn and X jumps into its
   place, with a note that I'm more active there. It gives up after a couple of tries,
   so anyone who really wants LinkedIn still gets there; keyboard focus
   and taps never dodge. */

export const DODGES = 2;
export const NOTES = ["i'm more active on X", "no really, i barely check LinkedIn", "fine, go ahead"] as const;

/* Whether LinkedIn still dodges after this many dodges. */
export function dodges(count: number): boolean {
  return count < DODGES;
}

/* The list with two entries swapped; the same list when either is missing. */
export function swap<T>(list: readonly T[], a: (item: T) => boolean, b: (item: T) => boolean): readonly T[] {
  const i = list.findIndex(a);
  const j = list.findIndex(b);
  if (i < 0 || j < 0 || i === j) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j] as T, next[i] as T];
  return next;
}
