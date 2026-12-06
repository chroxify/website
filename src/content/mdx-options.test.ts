import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import { MDX_OPTIONS } from "./mdx-options";

const source = `---
title: Sample
---

## Why it moves

| Token | Value |
| ----- | ----- |
| ease  | 0.2s  |

\`\`\`ts title="answer.ts"
const answer = 42;
\`\`\`

\`\`\`
plain fence
\`\`\`
`;

const output = String(await compile(source, MDX_OPTIONS));

describe("MDX options", () => {
  test("exports the frontmatter and keeps it out of the body", () => {
    expect(output).toContain("export const frontmatter");
    expect(output).toContain('"title": "Sample"');
    expect(output).not.toContain("title: Sample");
  });

  test("gives headings ids from their text", () => {
    expect(output).toContain('id: "why-it-moves"');
  });

  test("turns GFM tables into tables", () => {
    expect(output).toContain("_components.table");
  });

  test("highlights code with both themes as variables and no inline colour", () => {
    expect(output).toContain("--shiki-light");
    expect(output).toContain("--shiki-dark");
    expect(output).toContain("language-ts");
    expect(output).not.toMatch(/"color":/);
  });

  test("a fence's title lands on its <pre> for the code block's bar", () => {
    expect(output).toContain('"data-title": "answer.ts"');
  });

  test("a fence without a language still compiles, as plain text", () => {
    expect(output).toContain("plain fence");
  });
});
