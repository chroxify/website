import type { ReactNode } from "react";
import { Chip } from "@/components/ui";
import type { Heading } from "@/content/rehype-headings";
import { cx } from "@/lib/cx";
import { formatPostDate } from "@/lib/period";
import { SectionIndex } from "./section-index";

/* The page every post, craft and case study reads in. Its header is the
   home page's: the title with what it is beside it on the right (the date,
   or a case study's company and year), the description under it, then the
   body as long-form text in the site's column. With two or more sections
   the index stands in the left gutter of a wide screen. A draft (only ever
   seen in dev) says so beside its title. */
export function ArticleLayout({
  title,
  description,
  date,
  draft,
  aside,
  badge,
  headings = [],
  arriving = false,
  children,
  className,
}: {
  title: string;
  description?: string;
  date?: string;
  draft?: boolean;
  /* What stands at the right of the title line in place of the date,
     such as a case study's company and year. */
  aside?: ReactNode;
  /* A chip beside the title, such as a case study's Sample. */
  badge?: ReactNode;
  headings?: Heading[];
  /* The body has just arrived after the page drew: it eases in. */
  arriving?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const side =
    aside ??
    (date ? (
      <time dateTime={date} className="tabular-nums">
        {formatPostDate(date)}
      </time>
    ) : null);
  return (
    <article className={cx("article relative", className)}>
      {headings.length > 1 ? <SectionIndex headings={headings} /> : null}
      <header className="flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h1 className="flex flex-wrap items-center gap-x-2 text-base leading-5 font-medium text-balance text-fg-4">
            {title}
            {draft ? (
              <Chip tone="accent" size="xs">
                Draft
              </Chip>
            ) : null}
            {badge}
          </h1>
          {side ? <p className="flex items-center gap-x-1.5 text-sm leading-5 text-fg-2">{side}</p> : null}
        </div>
        {description ? <p className="text-sm leading-[18px] text-pretty text-fg-2">{description}</p> : null}
      </header>
      <div className={cx("prose article-body mt-6", arriving && "article-arrive")}>{children}</div>
    </article>
  );
}
