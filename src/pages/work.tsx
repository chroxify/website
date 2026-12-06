import { ArticleLayout, mdxComponents, useEntry } from "@/components/article";
import { Chip, LoadFailed, TextLink } from "@/components/ui";
import { findBySlug, work } from "@/content/collections";
import type { WorkMeta } from "@/content/frontmatter";
import { findJob } from "@/content/home";
import { canOpen } from "@/lib/draft";
import { yearOf } from "@/lib/period";
import { useTitle } from "@/lib/title";
import { NotFoundPage } from "./not-found";

/* /work/:slug: a case study, one MDX file under content/work. It reads in
   the article layout like a post: the year and the company beside the
   title, a Sample chip until the real write-up lands, then the write-up
   itself with its section index. */
export function WorkPage({ slug }: { slug: string }) {
  const source = findBySlug(work, slug);
  if (!source || !canOpen(source.meta)) return <NotFoundPage />;
  return <CaseStudy key={slug} source={source} />;
}

function CaseStudy({ source }: { source: (typeof work)[number] }) {
  const { meta } = source;
  useTitle(meta.title);
  const { entry, failed, late } = useEntry(source);
  const Body = entry?.default;
  const job = findJob(meta.company);
  return (
    <div className="flex flex-col gap-16">
      <ArticleLayout
        title={meta.title}
        description={meta.description}
        draft={meta.draft}
        badge={meta.sample ? <Chip size="xs">Sample</Chip> : null}
        aside={<CaseMeta meta={meta} />}
        headings={entry?.headings ?? []}
        arriving={late}
      >
        {Body ? <Body components={mdxComponents} /> : failed ? <LoadFailed /> : <div aria-busy className="min-h-40" />}
      </ArticleLayout>
      <p className="border-t pt-6 text-sm text-fg-2">
        <TextLink href="/#experience">Back to {job ? job.name : "experience"}</TextLink>
      </p>
    </div>
  );
}

function CaseMeta({ meta }: { meta: WorkMeta }) {
  return (
    <>
      <span className="tabular-nums">{yearOf(meta.date)}</span>
      <span aria-hidden>·</span>
      <span>{meta.company}</span>
    </>
  );
}

