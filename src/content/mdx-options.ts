/* How MDX is compiled, shared by the Vite plugin and the tests so both
   compile a file the same way.

   - Frontmatter is stripped from the body and also exported as
     `frontmatter`; the lists read it through `virtual:content` instead.
   - GFM adds tables, task lists, strikethrough and autolinks.
   - Every heading gets an id from its text, for links to a section, and
     the h2 and h3 headings are exported as `headings` for the section
     index (`rehype-headings.ts`).
   - Code is highlighted here, at build time, with Shiki: each token
     carries its light and dark colour as `--shiki-light` and
     `--shiki-dark`, and the stylesheet picks one by theme, so no
     highlighter ships to the browser. */
import rehypeShiki, { type RehypeShikiOptions } from "@shikijs/rehype";
import type { CompileOptions } from "@mdx-js/mdx";
import rehypeSlug from "rehype-slug";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import { parseFenceMeta } from "../components/article/logic.ts";
import { rehypeHeadings, rehypeTocLabels } from "./rehype-headings.ts";

export const SHIKI_OPTIONS: RehypeShikiOptions = {
  themes: { light: "github-light", dark: "github-dark" },
  /* The few GitHub colours under 4.5:1 on our code surface (bg-2), each
     darkened (light) or lifted (dark) just enough to read, in its hue. */
  colorReplacements: {
    "github-light": { "#6a737d": "#5f6772", "#22863a": "#1c7c36", "#d73a49": "#c42d3c", "#e36209": "#b34700" },
    "github-dark": { "#6a737d": "#8b949e" },
  },
  /* No inline colour: both themes are variables, chosen in CSS. */
  defaultColor: false,
  /* A fence without a language, or one Shiki does not know, stays plain. */
  defaultLanguage: "text",
  fallbackLanguage: "text",
  /* Keep the fence's language on the <pre> for the code block's label. */
  addLanguageClass: true,
  /* ```tsx title="button.tsx" names the block: the title lands on the
     <pre> as data-title, and the code block shows it in its bar. */
  parseMetaString: (meta) => parseFenceMeta(meta),
};

export const MDX_OPTIONS = {
  remarkPlugins: [remarkFrontmatter, [remarkMdxFrontmatter, { name: "frontmatter" }], remarkGfm],
  rehypePlugins: [rehypeTocLabels, rehypeSlug, rehypeHeadings, [rehypeShiki, SHIKI_OPTIONS]],
} satisfies Pick<CompileOptions, "remarkPlugins" | "rehypePlugins">;
