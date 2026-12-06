/* The site's posts, crafts and case studies, newest first. In dev they
   include drafts (each with `meta.draft`), in a production build they do
   not; see `vite-plugin.ts`. A body loads on demand with `load()`. */
import { crafts as craftSources, posts as postSources, upcoming, work as workSources } from "virtual:content";
import { byDate } from "./collection";
import type { PostSummary } from "./home";

export const posts = byDate(postSources);
export const crafts = byDate(craftSources);
export const work = byDate(workSources);

/* What the Writing lists show: every published post, then every draft as
   a "Soon" row with no link, in dev and production alike. */
export const postRows: PostSummary[] = [
  ...posts.filter(({ meta }) => !meta.draft).map(({ meta }) => meta),
  ...byDate(upcoming.posts.map((meta) => ({ meta }))).map(({ meta }) => meta),
];

export { findBySlug } from "./collection";
