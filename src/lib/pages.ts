/* Every page the site prerenders, with what its <head> says. Fed the
   build's content lists by `src/routes.ts`, and fixtures by its test. */
import type { CraftMeta, PostMeta, WorkMeta } from "@/content/frontmatter";
import { socials } from "@/content/home";
import { absoluteUrl, OG_IMAGE, type PageHead, SITE_DESCRIPTION } from "./head";
import { WRITING_DESCRIPTION } from "./rss";
import { pageTitle } from "./title";

const AUTHOR = { "@type": "Person", name: pageTitle(), url: absoluteUrl("/") };

/* Who the site is about, for search: the home page's JSON-LD. */
export function personData(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    ...AUTHOR,
    jobTitle: "Design Engineer",
    description: SITE_DESCRIPTION,
    image: absoluteUrl(OG_IMAGE),
    sameAs: socials.filter((social) => social.href.startsWith("https://")).map((social) => social.href),
  };
}

/* A published post, for search: its title, date, card and author. */
export function postData(meta: PostMeta): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: meta.title,
    description: meta.description,
    datePublished: meta.date,
    url: absoluteUrl(`/writing/${meta.slug}`),
    image: absoluteUrl(postCard(meta).image ?? OG_IMAGE),
    author: AUTHOR,
  };
}

type Lists = {
  posts: ReadonlyArray<{ meta: PostMeta }>;
  crafts: ReadonlyArray<{ meta: CraftMeta }>;
  work: ReadonlyArray<{ meta: WorkMeta }>;
};

/* A post's own Open Graph card: its title and date on the site's card,
   drawn once from scripts/og-post.html into public/og/<slug>.png (the
   content tests fail when a published post has none). */
export function postCard(meta: PostMeta): Pick<PageHead, "image" | "imageAlt"> {
  return { image: `/og/${meta.slug}.png`, imageAlt: `${meta.title}, by Christo Todorov` };
}

export function sitePages({ posts, crafts, work }: Lists): PageHead[] {
  const article = (path: string, meta: PostMeta | CraftMeta | WorkMeta): PageHead => ({
    path,
    title: meta.title,
    description: meta.description,
    type: "article",
    date: meta.date,
  });
  return [
    { path: "/", jsonLd: personData() },
    { path: "/writing", title: "Writing", description: WRITING_DESCRIPTION },
    ...posts.map(({ meta }) => ({ ...article(`/writing/${meta.slug}`, meta), ...postCard(meta), jsonLd: postData(meta) })),
    { path: "/crafts", title: "Crafts", description: "Small interface studies, each one live: open it and play with it." },
    ...crafts.map(({ meta }) => article(`/crafts/${meta.slug}`, meta)),
    ...work.map(({ meta }) => article(`/work/${meta.slug}`, meta)),
    { path: "/txt", title: "Plain text", description: "This whole site as plain text." },
  ];
}

/* The kind and slug a path's body comes from, or null for a page with no
   MDX body. Main.tsx loads that body before it hydrates the page. */
export function bodyFor(path: string): { kind: "posts" | "crafts" | "work"; slug: string } | null {
  const match = /^\/(writing|crafts|work)\/([^/]+)$/.exec(path);
  if (!match) return null;
  const kind = match[1] === "writing" ? "posts" : (match[1] as "crafts" | "work");
  return { kind, slug: decodeURIComponent(match[2] ?? "") };
}
