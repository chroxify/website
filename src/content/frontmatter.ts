/* The frontmatter each kind of content carries, checked when the site
   builds. A file with a missing or wrong field stops the build with its
   path and the field, so a typo never ships as an empty title or a post
   dated "undefined". This file runs in Node (the Vite plugin) and in the
   browser (the types), so it imports nothing. */

export type Kind = "posts" | "crafts" | "work";

export const KINDS: readonly Kind[] = ["posts", "crafts", "work"];

type Base = {
  slug: string;
  title: string;
  description: string;
  /* ISO day, YYYY-MM-DD, so dates sort as text. */
  date: string;
  /* Shown in dev with a Draft chip; left out of a production build. */
  draft: boolean;
};

export type PostMeta = Base & { kind: "posts" };
/* A small interface study: its still for the home list's pointer preview. */
export type CraftMeta = Base & {
  kind: "crafts";
  /* A WebP under src/assets/crafts, the demo alone on the page's
     background: 960px square, or 1440×720 for a wide tile. */
  image: string;
  /* A 2:1 still rather than a square one. */
  wide: boolean;
  /* A still drawn for dark, for one that holds photographs: inverting it
     would turn them into negatives. A still without one is inverted. */
  darkImage?: string;
};

/* A case study, written as a project write-up under one job. */
export type WorkMeta = Base & {
  kind: "work";
  /* The job it belongs to, by its name on the home page ("Superwall"). */
  company: string;
  /* One line for the row: the kind of work. */
  type: string;
  role: string;
  /* A stand-in until the real write-up lands; its page says so. */
  sample: boolean;
};

export type Meta = PostMeta | CraftMeta | WorkMeta;
export type MetaOf<K extends Kind> = Extract<Meta, { kind: K }>;

export class FrontmatterError extends Error {}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Data = Record<string, unknown>;

function text(data: Data, field: string, where: string): string {
  const value = data[field];
  if (typeof value !== "string" || value.trim() === "") {
    throw new FrontmatterError(`${where}: \`${field}\` must be a non-empty string`);
  }
  return value.trim();
}

function flag(data: Data, field: string, where: string): boolean {
  const value = data[field];
  if (value === undefined) return false;
  if (typeof value !== "boolean") throw new FrontmatterError(`${where}: \`${field}\` must be true or false`);
  return value;
}

/* YAML may hand a bare date over as a Date; either way it becomes the day. */
function day(data: Data, where: string): string {
  const value = data.date;
  const iso = value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString().slice(0, 10) : value;
  if (typeof iso !== "string" || !ISO_DAY.test(iso) || Number.isNaN(Date.parse(iso))) {
    throw new FrontmatterError(`${where}: \`date\` must be a day written YYYY-MM-DD`);
  }
  return iso;
}

/* Checks one file's frontmatter. `file` is its name without `.mdx`: the
   slug must equal it, so a URL can always be found from the file and back. */
export function parseMeta<K extends Kind>(kind: K, file: string, data: unknown): MetaOf<K> {
  const where = `content/${kind}/${file}.mdx`;
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new FrontmatterError(`${where}: missing frontmatter`);
  }
  const fields = data as Data;
  const slug = text(fields, "slug", where);
  if (!SLUG.test(slug)) throw new FrontmatterError(`${where}: \`slug\` must be lower-case words joined by hyphens`);
  if (slug !== file) throw new FrontmatterError(`${where}: \`slug\` is "${slug}" but the file is named "${file}"`);

  const base = {
    slug,
    title: text(fields, "title", where),
    description: text(fields, "description", where),
    date: day(fields, where),
    draft: flag(fields, "draft", where),
  };
  if (kind === "posts") return { ...base, kind } as MetaOf<K>;
  if (kind === "crafts") {
    const dark = fields.darkImage === undefined ? undefined : text(fields, "darkImage", where);
    return {
      ...base,
      kind,
      image: text(fields, "image", where),
      wide: flag(fields, "wide", where),
      ...(dark ? { darkImage: dark } : {}),
    } as MetaOf<K>;
  }
  return {
    ...base,
    kind,
    company: text(fields, "company", where),
    type: text(fields, "type", where),
    role: text(fields, "role", where),
    sample: flag(fields, "sample", where),
  } as MetaOf<K>;
}
