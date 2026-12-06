/* The pure half of the content collections: sorting and finding. `collections.ts` feeds it the build's lists;
   the tests feed it their own. */
import type { Meta } from "./frontmatter";

export type Source<M extends Meta = Meta> = { meta: M; load: () => Promise<unknown> };

/* Newest first. Dates are ISO days, so they sort as text; on the same day
   the title decides, so the order never depends on the file system. */
export function byDate<M extends Meta, S extends { meta: M }>(list: readonly S[]): S[] {
  return [...list].sort((a, b) => b.meta.date.localeCompare(a.meta.date) || a.meta.title.localeCompare(b.meta.title));
}

export function findBySlug<S extends { meta: Meta }>(list: readonly S[], slug: string): S | undefined {
  return list.find((entry) => entry.meta.slug === slug);
}
