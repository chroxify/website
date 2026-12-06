import type { Experience, PostSummary, Project, RichText, Social } from "@/content/home";
import { formatPeriod, formatPostDate } from "./period";

/* The whole site as plain text, for /txt: the same words as the pages,
   in the same order, with every link written out after the words it sits
   on. Pure, so the page and its test read the same thing. */

export const SITE_ORIGIN = "https://chroxify.com";

type Entry = { slug: string; title: string; description: string; date: string };

export type SiteText = {
  name: string;
  role: string;
  intro: readonly RichText[];
  experience: readonly Experience[];
  projects: readonly Project[];
  posts: readonly PostSummary[];
  crafts: readonly Entry[];
  work: readonly (Entry & { company: string })[];
  socials: readonly Social[];
};

const WIDTH = 72;

/* Words wrapped to the page's width, each line indented by `indent`. */
export function wrap(text: string, indent = "", width = WIDTH): string {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && indent.length + line.length + 1 + word.length > width) {
      lines.push(indent + line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(indent + line);
  return lines.join("\n");
}

/* A rich run as text: a link keeps its words with the address after
   them in angle brackets; a place stays plain. */
export function richText(text: RichText, origin = SITE_ORIGIN): string {
  return text
    .map((part) => {
      if (typeof part === "string") return part;
      if ("href" in part) return `${part.text} <${absolute(part.href, origin)}>`;
      return part.text;
    })
    .join("");
}

/* An address as a reader can follow it from a text file. */
export function absolute(href: string, origin = SITE_ORIGIN): string {
  if (href.startsWith("mailto:")) return href.slice("mailto:".length);
  return href.startsWith("/") ? `${origin}${href}` : href;
}

const heading = (title: string) => `${title}\n${"-".repeat(title.length)}`;

/* `width` is the line the prose wraps to: 72 on a wide screen, narrower
   for a phone, where a 72-character line would wrap a second time and
   leave every paragraph ragged. */
export function siteText(site: SiteText, origin = SITE_ORIGIN, width = WIDTH): string {
  const blocks: string[] = [];
  blocks.push(`${site.name}\n${"=".repeat(site.name.length)}\n${site.role}`);
  blocks.push(site.intro.map((paragraph) => wrap(richText(paragraph, origin), "", width)).join("\n\n"));

  blocks.push(
    [
      heading("Experience"),
      ...site.experience.map((job) => {
        const head = `${job.name}, ${job.role} (${formatPeriod(job.period)})`;
        const link = job.href ? `\n  ${absolute(job.href, origin)}` : "";
        const studies = site.work
          .filter((entry) => entry.company === job.name)
          .map((entry) => `\n  - ${entry.title} <${origin}/work/${entry.slug}>`)
          .join("");
        return `${head}${link}\n${wrap(richText(job.description, origin), "  ", width)}${studies}`;
      }),
    ].join("\n\n"),
  );

  blocks.push(
    [
      heading("Projects"),
      ...site.projects.map(
        (project) =>
          `${project.name} (${project.year})\n  ${absolute(project.href, origin)}\n${wrap(richText(project.description, origin), "  ", width)}`,
      ),
    ].join("\n\n"),
  );

  if (site.posts.length > 0) {
    blocks.push(
      [
        heading("Writing"),
        ...site.posts.map((post) => `${post.title} (${formatPostDate(post.date)})\n  ${origin}/writing/${post.slug}`),
      ].join("\n\n"),
    );
  }

  blocks.push(
    [
      heading("Experiments"),
      ...site.crafts.map((craft) => `${craft.title}\n  ${origin}/crafts/${craft.slug}\n${wrap(craft.description, "  ", width)}`),
    ].join("\n\n"),
  );

  blocks.push(
    [heading("Contact"), ...site.socials.map((social) => `${social.name}: ${absolute(social.href, origin)}`)].join("\n"),
  );

  blocks.push("There are a few Easter eggs on the real site. Type \"eggs\" there to see them.");
  return `${blocks.join("\n\n\n")}\n`;
}
