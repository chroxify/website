import { useRef } from "react";
import { projectShotUrl } from "@/content/assets";
import { domainOf } from "@/lib/domain";
import { useStars } from "@/lib/stars";
import { type Badge, plainText, type Project, projects } from "@/content/home";
import { PointerPreview, type PreviewItem } from "./pointer-preview";
import { RichText } from "./rich-text";
import { Mark } from "./mark";
import { Leader, RowArrow, RowItem, RowMeta, RowName, Rows } from "./row";
import { Count, Section } from "./section";
import { Icon } from "@/components/ui/icon";

/* The card that follows the pointer, laid out like the Superwall card in
   the bio: the still of the site, then its mark, name and domain, its
   line in full, and what it achieved, if anything: its stars, a prize,
   a number it reached. */
const shots: PreviewItem[] = projects.flatMap((project) => {
  const src = project.preview ? projectShotUrl(project.preview) : undefined;
  if (!src) return [];
  return [
    {
      key: project.name,
      src,
      caption: (
        <>
          <span className="flex min-w-0 items-center gap-2">
            <Mark mark={project.mark} name={project.name} />
            <span className="shrink-0 font-medium text-fg-4">{project.name}</span>
            <span className="ml-auto min-w-0 truncate text-xs text-fg-1">{domainOf(project.href)}</span>
          </span>
          <span className="mt-1.5 block text-pretty">{plainText(project.description)}</span>
          <Badges badges={project.badges} />
        </>
      ),
    },
  ];
});

/* A star count the way GitHub writes it: 94, 677, 1.7k. */
export function formatStars(stars: number): string {
  if (stars < 1000) return String(Math.max(0, Math.floor(stars)));
  const thousands = Math.floor(stars / 100) / 10;
  return `${Number.isInteger(thousands) ? thousands.toFixed(0) : thousands}k`;
}

function badgeKey(badge: Badge): string {
  if (typeof badge === "string") return badge;
  if ("stars" in badge) return "stars";
  if ("installs" in badge) return "installs";
  return badge.award;
}

/* What a project achieved: a prize first, as a line of text with a
   wreath right under the description (a prize's name is too long for a
   pill), then pills for numbers (stars, installs, a count), each led by
   its Central icon. */
function Badges({ badges }: { badges: readonly Badge[] }) {
  const pills = badges.filter((badge) => typeof badge === "string" || !("award" in badge));
  const awards = badges.flatMap((badge) => (typeof badge !== "string" && "award" in badge ? [badge.award] : []));
  if (badges.length === 0) return null;
  return (
    <>
      {awards.map((award) => (
        <span key={award} className="mt-2 flex items-center gap-1.5 text-xs text-fg-3">
          <Icon name="IconWreathSimple" className="size-3.5 text-[#c9920a]" />
          {award}
        </span>
      ))}
      {pills.length > 0 ? (
        <span className="mt-2.5 flex flex-wrap gap-1">
          {pills.map((badge) => (
            <ProjectBadge key={badgeKey(badge)} badge={badge} />
          ))}
        </span>
      ) : null}
    </>
  );
}

const PILL = "inline-flex items-center gap-1 rounded-pill bg-bg-2 py-0.5 pr-2 pl-1.5 text-xs text-fg-3 tabular-nums";

/* One pill on a project's card: a gold star and the count, a download
   arrow and the installs, or a plain number. Stars are live: the written
   count first, then GitHub's once /api/stars answers (lib/stars.ts). */
function ProjectBadge({ badge }: { badge: Badge }) {
  const live = useStars();
  if (typeof badge === "string") {
    return <span className="rounded-pill bg-bg-2 px-2 py-0.5 text-xs text-fg-3 tabular-nums">{badge}</span>;
  }
  if ("stars" in badge) {
    return (
      <span className={PILL}>
        <Icon name="IconStarFilled" className="size-3 text-[#e0a10a]" />
        <span className="font-medium text-fg-4">{formatStars(live[badge.repo] ?? badge.stars)}</span>
        <span>stars</span>
      </span>
    );
  }
  if ("installs" in badge) {
    return (
      <span className={PILL}>
        <Icon name="IconCircleArrowDownFilled" className="size-3 text-fg-2" />
        <span className="font-medium text-fg-4">{badge.installs}</span>
        <span>installs</span>
      </span>
    );
  }
  return null;
}

/* Every project, newest first, at the height of the Writing and
   Experiments rows: its 18px mark, the name, its line, dots to the year.
   On a wide screen the line follows the name and wraps when it is long
   (never cut), and the card that follows a hovering pointer
   (PointerPreview) adds its badges. On a phone, which has no hover, the line wraps in full
   under the name, so nothing is out of reach. One hover surface glides
   over all of them. */
export function ProjectList() {
  const list = useRef<HTMLDivElement>(null);
  return (
    <Section id="projects" title="Projects" aside={<Count value={projects.length} label="projects" />}>
      <div ref={list}>
        <Rows label="Projects">
          {projects.map((project) => (
            <ProjectRow key={project.name} project={project} />
          ))}
        </Rows>
      </div>
      <PointerPreview list={list} variant="site" items={shots} />
    </Section>
  );
}

export function ProjectRow({ project }: { project: Project }) {
  return (
    <RowItem dense>
      <div data-preview={project.name} className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm sm:flex-nowrap">
        <span className="flex h-5 shrink-0 items-center self-start">
          <Mark mark={project.mark} name={project.name} />
        </span>
        <RowName href={project.href} className="shrink-0 font-medium text-fg-4">
          {project.name}
        </RowName>
        <span className="order-last min-w-0 basis-full pl-[26px] text-pretty text-fg-2 sm:order-none sm:basis-auto sm:pl-0">
          <RichText text={project.description} linkClass="relative z-10" />
        </span>
        <Leader />
        <RowMeta>{project.year}</RowMeta>
        <RowArrow />
      </div>
    </RowItem>
  );
}
