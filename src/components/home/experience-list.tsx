import { work as allWork } from "@/content/collections";
import type { Experience } from "@/content/home";
import { experience, workFor } from "@/content/home";
import type { WorkMeta } from "@/content/frontmatter";
import { cx } from "@/lib/cx";
import { formatPeriod, yearOf } from "@/lib/period";
import { RichText } from "./rich-text";
import { Leader, RowArrow, RowItem, RowMark, RowMeta, RowName, Rows } from "./row";
import { Section } from "./section";

/* Each job is a row: mark, company, role, dots to the years, and a line
   on what the work is. Under Superwall, its pieces of work hang off a
   thin guide that starts just under the mark, like bullet points, each a
   row of its own that opens its case study. One hover surface glides
   over all of them. */
export function ExperienceList() {
  return (
    <Section id="experience" title="Experience">
      <Rows label="Experience" className="gap-1">
        {experience.map((job) => (
          <JobRows key={job.name} job={job} />
        ))}
      </Rows>
    </Section>
  );
}

/* The guide's x: the row's 10px inset plus half the 18px mark. */
const STEM_X = "left-[calc(0.625rem+0.5625rem-0.5px)]";

function JobRows({ job }: { job: Experience }) {
  /* Case studies show once published; a draft is a 404 like a draft post. */
  const work = workFor(job, allWork).filter((entry) => !entry.meta.draft);
  return (
    <li>
      <ul aria-label={job.name} className="flex flex-col">
        {/* 7px above and below: with the 3px that centres the mark on its
            24px title line, the mark sits 10px from the top edge, the
            same as the row's 10px side inset. */}
        <RowItem linked={Boolean(job.href)} dense="card">
          {work.length > 0 ? (
            /* From 4px under the mark (7px row padding, 3px to centre the
               18px mark on the 24px title line, the mark) down to the
               row's end, where the first piece picks it up. */
            <span aria-hidden className={cx("absolute top-[calc(7px+3px+1.125rem+0.25rem)] bottom-0 border-l border-(--hairline-strong)", STEM_X)} />
          ) : null}
          <div className="grid grid-cols-[1.125rem_minmax(0,1fr)] gap-x-2.5">
            <RowMark mark={job.mark} name={job.name} />
            <div className="flex min-w-0 items-baseline gap-x-2">
              {job.href ? (
                <RowName href={job.href} wrap className="font-medium text-fg-4">
                  {job.name}
                </RowName>
              ) : (
                <span className="min-w-0 font-medium text-pretty text-fg-4">{job.name}</span>
              )}
              <span className="hidden min-w-0 truncate text-sm text-fg-2 sm:inline">{job.role}</span>
              <Leader />
              <RowMeta>{formatPeriod(job.period)}</RowMeta>
              {job.href ? <RowArrow /> : null}
            </div>
            <p className="col-start-2 text-sm text-pretty text-fg-2">
              <span className="sm:hidden">{job.role}. </span>
              <RichText text={job.description} linkClass="relative z-10" />
            </p>
          </div>
        </RowItem>
        {work.map((item, index) => (
          <WorkRow key={item.meta.slug} work={item.meta} last={index === work.length - 1} />
        ))}
      </ul>
    </li>
  );
}

/* A piece of work under its job. The guide is the tree's stem: it runs
   down from the job's mark and turns into this row; the last row ends
   it with a soft corner. */
function WorkRow({ work, last }: { work: WorkMeta; last: boolean }) {
  const stem = cx("absolute border-(--hairline-strong)", STEM_X);
  return (
    <RowItem dense>
      <span aria-hidden className={cx(stem, "top-0 w-2.5 border-l", last ? "h-1/2 rounded-bl-[0.375rem] border-b" : "h-full")} />
      {!last ? <span aria-hidden className={cx(stem, "top-1/2 w-2.5 border-t")} /> : null}
      <div className="flex min-w-0 items-baseline gap-2 pl-[calc(1.125rem+0.625rem)] text-sm">
        <RowName href={`/work/${work.slug}`} external={false} className="shrink-0 text-fg-4">
          {work.title}
        </RowName>
        <span className="hidden min-w-0 truncate text-fg-2 sm:inline">{work.type}</span>
        <Leader />
        <RowMeta>{yearOf(work.date)}</RowMeta>
        <RowArrow external={false} />
      </div>
    </RowItem>
  );
}
