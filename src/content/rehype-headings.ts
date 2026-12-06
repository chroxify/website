/* Exports a file's section headings as `headings`, for the section index.

   Runs after rehype-slug, so every heading already has the id a link to
   it uses. Only h2 and h3 are listed: h1 is the page title, and anything
   deeper is too fine for an index. Done at build time, so the index is in
   the compiled module, and later in the prerendered HTML, without reading
   the page after it draws. */
import type { Element, Root } from "hast";
import { toString } from "hast-util-to-string";
import { valueToEstree } from "estree-util-value-to-estree";

/* `label` is a shorter name for the section index, set in MDX with a
   `<Toc label="…" />` inside the heading, for a heading too long to fit
   the index without being cut off. */
export type Heading = { id: string; title: string; depth: 2 | 3; label?: string };

type JsxNode = { type: string; name?: string | null; attributes?: { type: string; name?: string; value?: unknown }[] };

const LABEL = "dataTocLabel";

/* Runs before rehype-slug: a `<Toc label="…" />` inside a heading comes
   out of the heading, with the space before it, so the heading's text and
   id are only its title, and its label is kept on the heading. */
export function rehypeTocLabels() {
  return (tree: Root) => {
    const walk = (node: Root | Element) => {
      for (const child of node.children) {
        if (child.type !== "element") continue;
        if (!DEPTHS[child.tagName]) {
          walk(child);
          continue;
        }
        const kids = child.children as unknown as JsxNode[];
        const at = kids.findIndex((kid) => kid.type === "mdxJsxTextElement" && kid.name === "Toc");
        if (at < 0) continue;
        const label = kids[at]!.attributes?.find((attribute) => attribute.name === "label")?.value;
        child.children.splice(at, 1);
        const before = child.children[at - 1];
        if (before?.type === "text") before.value = before.value.replace(/\s+$/, "");
        if (typeof label === "string" && label.trim()) child.properties = { ...child.properties, [LABEL]: label.trim() };
      }
    };
    walk(tree);
  };
}

function tocLabel(heading: Element): string | undefined {
  const label = heading.properties?.[LABEL];
  return typeof label === "string" ? label : undefined;
}

const DEPTHS: Record<string, Heading["depth"]> = { h2: 2, h3: 3 };

/* The h2 and h3 headings in document order, each with its id and text. A
   heading without an id (rehype-slug did not run, or it was written as
   JSX with none) cannot be linked to, so it is left out. */
export function collectHeadings(tree: Root): Heading[] {
  const found: Heading[] = [];
  const walk = (node: Root | Element) => {
    for (const child of node.children) {
      if (child.type !== "element") continue;
      const depth = DEPTHS[child.tagName];
      const id = child.properties?.id;
      if (depth && typeof id === "string" && id) {
        const title = toString(child).replace(/\s+/g, " ").trim();
        const label = tocLabel(child);
        delete child.properties[LABEL];
        if (title) found.push(label ? { id, title, depth, label } : { id, title, depth });
        continue;
      }
      walk(child);
    }
  };
  walk(tree);
  return found;
}

export function rehypeHeadings() {
  return (tree: Root) => {
    const headings = collectHeadings(tree);
    /* An ESM node MDX turns into `export const headings = [...]`. */
    tree.children.unshift({
      type: "mdxjsEsm",
      value: "",
      data: {
        estree: {
          type: "Program",
          sourceType: "module",
          body: [
            {
              type: "ExportNamedDeclaration",
              specifiers: [],
              declaration: {
                type: "VariableDeclaration",
                kind: "const",
                declarations: [
                  {
                    type: "VariableDeclarator",
                    id: { type: "Identifier", name: "headings" },
                    init: valueToEstree(headings),
                  },
                ],
              },
            },
          ],
        },
      },
    } as unknown as Root["children"][number]);
  };
}
