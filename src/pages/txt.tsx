import { Fragment, useEffect, useState } from "react";
import { crafts, posts, work } from "@/content/collections";
import { experience, intro, projects, socials } from "@/content/home";
import { EGGS, found } from "@/lib/eggs";
import { siteText } from "@/lib/site-text";
import { SITE_NAME, useTitle } from "@/lib/title";

/* /txt: the whole site as plain text, the same words in the same order,
   set in the mono face, with no header, footer or anything drawn: only
   the words, in the page's column. Addresses in it are links, so it still
   works as a page; everything else is just text to read, copy or pipe.
   Reaching it is an Easter egg, announced the only way this page can: as
   one more line of text at its end. */
const SITE: Parameters<typeof siteText>[0] = {
  name: SITE_NAME,
  role: "Design Engineer",
  intro,
  experience,
  projects,
  posts: posts.filter((post) => !post.meta.draft).map((post) => post.meta),
  crafts: crafts.filter((craft) => !craft.meta.draft).map((craft) => craft.meta),
  work: work.filter((entry) => !entry.meta.draft).map((entry) => entry.meta),
  socials,
};
export const SITE_TEXT = siteText(SITE);

/* The same text wrapped three times: 72 characters on a wide screen, and
   narrower lines for phones, where a 72-character line would wrap again
   and leave every paragraph ragged. CSS shows the one whose lines fit the
   column (`.site-text[data-width]` in global.css), so the prerendered
   page is already right and nothing reflows when it hydrates. */
const VERSIONS = [72, 44, 34].map((width) => ({ width, text: width === 72 ? SITE_TEXT : siteText(SITE, undefined, width) }));

const ADDRESS = /(https?:\/\/[^\s>]+|[\w.+-]+@[\w-]+\.[\w.]+)/g;

export function TxtPage() {
  useTitle("Plain text");
  const [egg, setEgg] = useState(false);
  useEffect(() => {
    if (found("txt")) setEgg(true);
  }, []);
  const name = EGGS.find((candidate) => candidate.id === "txt")?.name;
  return (
    <main className="column py-(--space-page)">
      {VERSIONS.map(({ width, text }) => (
        <pre key={width} data-width={width} className="site-text font-mono text-xs leading-5 whitespace-pre-wrap text-fg-3">
          <a href="/" className="link">
            {"<- the full site"}
          </a>
          {"\n\n"}
          {text.split(ADDRESS).map((part, index) =>
            index % 2 === 1 ? (
              <a
                key={index}
                href={part.includes("@") && !part.startsWith("http") ? `mailto:${part}` : part}
                className="link"
              >
                {part}
              </a>
            ) : (
              <Fragment key={index}>{part}</Fragment>
            ),
          )}
          {egg ? `\n\n* You found an Easter egg: ${name}.\n` : null}
        </pre>
      ))}
    </main>
  );
}
