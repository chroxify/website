/* `virtual:content`: the list of posts, crafts and case studies, read from
   `content/<kind>/*.mdx` when the site builds.

   Each entry carries its checked frontmatter and a `load()` that imports
   the MDX body as its own chunk, so a list page never downloads the posts
   it lists. A draft's body is importable only in dev (for previewing it
   with `?draft`); a production build leaves its import out, so no chunk
   exists to reach. Every draft's frontmatter is also written to
   `upcoming`, in both modes, so lists can show it as "Soon" without a
   link.

   Runs in Node inside Vite; the browser only sees the module it writes. */
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import type { Plugin } from "vite";
import { parse as parseYaml } from "yaml";
import { KINDS, type Kind, type Meta, parseMeta } from "./frontmatter.ts";

export const VIRTUAL_ID = "virtual:content";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

export type Entry = { meta: Meta; path: string };

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/* The YAML block at the top of an MDX file, as data. */
export function readFrontmatter(source: string): unknown {
  const match = FRONTMATTER.exec(source);
  return match ? parseYaml(match[1] ?? "") : undefined;
}

/* Every `.mdx` file of one kind, checked. A missing folder is an empty list. */
export function readKind(root: string, kind: Kind): Entry[] {
  const dir = join(root, "content", kind);
  let files: string[];
  try {
    files = readdirSync(dir).filter((name) => name.endsWith(".mdx"));
  } catch {
    return [];
  }
  return files.sort().map((name) => {
    const path = join(dir, name);
    const meta = parseMeta(kind, basename(name, ".mdx"), readFrontmatter(readFileSync(path, "utf8")));
    return { meta, path };
  });
}

/* The module's source: one array per kind, each entry its meta and a lazy
   import of its body. `path` is written root-relative (`/content/...`) so
   Vite resolves it the same in dev, the client build and the server build. */
export function contentModule(root: string, entries: Record<Kind, Entry[]>, includeDrafts: boolean): string {
  const lines = KINDS.map((kind) => {
    const items = entries[kind]
      .filter((entry) => includeDrafts || !entry.meta.draft)
      .map((entry) => {
        const url = `/${relative(root, entry.path).split(sep).join("/")}`;
        return `  { meta: ${JSON.stringify(entry.meta)}, load: () => import(${JSON.stringify(url)}) },`;
      });
    return `export const ${kind} = [\n${items.join("\n")}\n];`;
  });
  const upcoming = KINDS.map(
    (kind) => `  ${kind}: ${JSON.stringify(entries[kind].filter((entry) => entry.meta.draft).map((entry) => entry.meta))},`,
  );
  return `${lines.join("\n")}\nexport const upcoming = {\n${upcoming.join("\n")}\n};\n`;
}

export function content(): Plugin {
  let root = process.cwd();
  let includeDrafts = true;
  const readAll = () =>
    Object.fromEntries(KINDS.map((kind) => [kind, readKind(root, kind)])) as Record<Kind, Entry[]>;

  return {
    name: "site:content",
    configResolved(config) {
      root = config.root;
      /* Drafts show while writing (`vite dev`) and nowhere else. */
      includeDrafts = config.command === "serve";
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      /* In `vite build --watch`, rebuild when a content file is added,
         removed or edited. Not in dev: there Vite would treat each watched
         folder as an import of this module and fail to resolve it, and
         configureServer below already watches them. */
      if (!includeDrafts) for (const kind of KINDS) this.addWatchFile(join(root, "content", kind));
      return contentModule(root, readAll(), includeDrafts);
    },
    configureServer(server) {
      const contentDir = join(root, "content") + sep;
      const refresh = (file: string) => {
        if (!file.startsWith(contentDir) || !file.endsWith(".mdx")) return;
        const module = server.environments.client.moduleGraph.getModuleById(RESOLVED_ID);
        if (!module) return;
        server.environments.client.moduleGraph.invalidateModule(module);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.add(contentDir);
      server.watcher.on("add", refresh);
      server.watcher.on("unlink", refresh);
      /* An edit to the body hot-reloads through the MDX plugin; only a
         change to the frontmatter needs the list rebuilt. */
      const headOf = (file: string) => FRONTMATTER.exec(readFileSync(file, "utf8"))?.[1] ?? "";
      const seen = new Map<string, string>();
      for (const kind of KINDS) {
        const dir = join(root, "content", kind);
        try {
          for (const name of readdirSync(dir)) if (name.endsWith(".mdx")) seen.set(join(dir, name), headOf(join(dir, name)));
        } catch {
          /* No folder for this kind yet. */
        }
      }
      server.watcher.on("change", (file) => {
        if (!file.startsWith(contentDir) || !file.endsWith(".mdx")) return;
        const head = headOf(file);
        const before = seen.get(file);
        seen.set(file, head);
        if (before !== head) refresh(file);
      });
    },
  };
}
