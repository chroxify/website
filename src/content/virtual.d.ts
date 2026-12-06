/* The module `src/content/vite-plugin.ts` writes at build time. */
declare module "virtual:content" {
  import type { MDXContent } from "mdx/types";
  import type { CraftMeta, PostMeta, WorkMeta } from "@/content/frontmatter";
  import type { Heading } from "@/content/rehype-headings";

  type Loaded = { default: MDXContent; headings: Heading[] };
  type Source<M> = { meta: M; load: () => Promise<Loaded> };

  export const posts: Source<PostMeta>[];
  export const crafts: Source<CraftMeta>[];
  export const work: Source<WorkMeta>[];
  /* Every draft's frontmatter, in dev and production alike. */
  export const upcoming: { posts: PostMeta[]; crafts: CraftMeta[]; work: WorkMeta[] };
}

declare module "*.mdx" {
  import type { MDXContent } from "mdx/types";
  import type { Heading } from "@/content/rehype-headings";
  export const frontmatter: Record<string, unknown>;
  export const headings: Heading[];
  const Content: MDXContent;
  export default Content;
}
