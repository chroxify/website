import { describe, expect, test } from "bun:test";
import { compile, run } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import { MDX_OPTIONS } from "./mdx-options";
import type { Heading } from "./rehype-headings";

async function headingsOf(source: string) {
  const code = String(await compile(source, { ...MDX_OPTIONS, outputFormat: "function-body" }));
  const module = await run(code, { ...runtime, baseUrl: import.meta.url });
  return module.headings as Heading[];
}

describe("rehypeHeadings", () => {
  test("exports h2 and h3 in order with the ids rehype-slug gave them", async () => {
    const headings = await headingsOf(`# Title

## Colour

### The ramps

Some text.

## Type and \`code\`

#### Too deep
`);
    expect(headings).toEqual([
      { id: "colour", title: "Colour", depth: 2 },
      { id: "the-ramps", title: "The ramps", depth: 3 },
      { id: "type-and-code", title: "Type and code", depth: 2 },
    ]);
  });

  test("two headings with one text get distinct ids", async () => {
    const headings = await headingsOf("## Notes\n\n## Notes\n");
    expect(headings.map((heading) => heading.id)).toEqual(["notes", "notes-1"]);
  });

  test("a <Toc /> inside a heading gives the index a shorter label", async () => {
    const headings = await headingsOf('## A very long section title that would be cut off <Toc label="Short" />\n\n## Plain\n');
    expect(headings).toEqual([
      { id: "a-very-long-section-title-that-would-be-cut-off", title: "A very long section title that would be cut off", depth: 2, label: "Short" },
      { id: "plain", title: "Plain", depth: 2 },
    ]);
  });

  test("a file with no sections exports an empty list", async () => {
    expect(await headingsOf("Just a paragraph.\n")).toEqual([]);
  });
});
