import type { MDXComponents } from "mdx/types";
import { Anchor } from "@/components/ui";
import { CodeBlock } from "./code-block";
import { Controls, Segmented, Slider, Toggle } from "./controls";
import { DemoFrame } from "./demo-frame";
import { Clip, Figure } from "./figure";
import { PropsTable } from "./props-table";
import { SideNote } from "./side-note";

/* What MDX draws with: links go through the site's one Anchor (a page of
   the site through the router, another site in a new tab), fences become
   code blocks, and the article pieces can be used by name in any post
   without an import. */
export const mdxComponents: MDXComponents = {
  a: ({ href, ...props }) => (href ? <Anchor href={href} {...props} /> : <a {...props} />),
  pre: CodeBlock,
  table: (props) => (
    <div className="table-wrap not-prose">
      <table {...props} />
    </div>
  ),
  Controls,
  DemoFrame,
  Clip,
  Figure,
  PropsTable,
  Segmented,
  SideNote,
  Slider,
  Toggle,
};
