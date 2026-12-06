import type { StarRepo } from "@/lib/stars";

/* The home page's content, carried over from the old site (website-2026,
   its published `main`) and kept as plain data so the components only draw
   it. Images are named by file; `src/content/assets.ts` turns a name into
   the built URL, and home.test.ts fails when a named file is missing. */

/* A run of text with inline links, so a description can link a word
   without the data holding markup. */
export type InlineLink = { text: string; href: string };
/* A place named in the text: on hover it opens a small map with a pin
   (place-card.tsx). */
export type InlinePlace = { text: string; place: "berlin" };
/* A hobby named in the text: hovering it plays a small egg
   (home/hobby.tsx). */
export type Hobby = "people" | "traveling" | "skiing";
export type InlineHobby = { text: string; hobby: Hobby };
export type RichText = readonly (string | InlineLink | InlinePlace | InlineHobby)[];

/* The small mark beside a name: the site's own icon, saved under
   src/assets/marks; a Central glyph on a quiet tile (Open Source is
   GitHub); or a tile with the name's first letter when a site has none. */
export type Mark =
  | { kind: "image"; file: string }
  | { kind: "glyph"; icon: "IconGithub" }
  | { kind: "monogram" };

/* A year span. `end: null` is ongoing, drawn as "Now". */
export type Period = { start: number; end: number | null };

export type Experience = {
  name: string;
  role: string;
  href?: string;
  mark: Mark;
  period: Period;
  description: RichText;
};

/* A badge on a project's card: something it achieved, never a word about
   what it is. A star count, installs ("1.1k+"), a prize (a line of text
   under the pills, too long for one), or a number it reached
   ("250+ icons"); home.test.ts keeps plain badges to numbers. */
export type Badge = string | { stars: number; repo: StarRepo } | { installs: string } | { award: string };

export type Project = {
  name: string;
  href: string;
  year: number;
  mark: Mark;
  /* The old site's line on it, word for word: after the name on the row
     (cut to one line on a wide screen, in full under the name on a phone)
     and in full on the floating preview card. */
  description: RichText;
  /* What it achieved, as badges on the floating preview card: its GitHub
     stars, a prize, a number it reached. Most projects have none, and
     their card shows none. */
  badges: readonly Badge[];
  /* A still of its site under src/assets/projects, shown beside the
     pointer on hover. A project whose site is gone has none. */
  preview?: string;
};

/* `icon` is a Central icon name (src/components/ui/icon-paths.ts). */
export type Social = {
  name: string;
  href: string;
  label: string;
  icon: "IconEmail1" | "IconX" | "IconGithub" | "IconLinkedin";
};

/* What a Writing row needs from a post. The posts themselves are MDX files
   in content/posts, listed by `@/content/collections`; a draft shows as a
   "Soon" row without a link. */
export type PostSummary = { slug: string; title: string; date: string; draft?: boolean };

export const intro: readonly RichText[] = [
  ["I am a designer & developer based in ", { text: "Berlin, Germany", place: "berlin" }, "."],
  [
    "Currently, I work as a design engineer at ",
    { text: "Superwall", href: "https://superwall.com" },
    ", the monetization layer behind 12k+ apps and $1.6B+ in annual subscription revenue, where I design and build everything from the dashboard and our canvas editor to our new framework for writing paywalls in code.",
  ],
  [
    "On the side, I love building a lot of side projects too, and some of my latest are ",
    { text: "Shinsa", href: "https://shinsa.dev" },
    ", an opinionated control plane for coding agents, and ",
    { text: "BuzzKit", href: "https://buzzkit.dev" },
    ", an open source, event-based alternative to OneSignal, while before that I built and scaled ",
    { text: "CruiseSignal", href: "https://cruisesignal.app" },
    " from launch to $10k in revenue in under two months, on over 10M organic views.",
  ],
  [
    "Outside of that, I enjoy learning new things, ",
    { text: "meeting new people", hobby: "people" },
    ", ",
    { text: "traveling", hobby: "traveling" },
    " and ",
    { text: "skiing", hobby: "skiing" },
    ".",
  ],
];

/* A small card that opens over a link in the bio: a still of the site,
   one line on what it is, and a few facts. `file` is under
   src/assets/previews/. */
export type Preview = {
  href: string;
  name: string;
  domain: string;
  file: string;
  line: string;
  facts: readonly string[];
};

export const previews: readonly Preview[] = [
  {
    href: "https://superwall.com",
    name: "Superwall",
    domain: "superwall.com",
    file: "superwall.webp",
    line: "The monetization layer for mobile apps: paywalls, onboarding and pricing experiments, changed remotely without an app release.",
    facts: ["12k+ apps", "$1.6B+ annual revenue", "~200M monthly users", "2B+ end users"],
  },
  {
    href: "https://shinsa.dev",
    name: "Shinsa",
    domain: "shinsa.dev",
    file: "shinsa.webp",
    line: "An opinionated control plane for coding agents: hand over the work, keep the decisions.",
    facts: [],
  },
  {
    href: "https://buzzkit.dev",
    name: "BuzzKit",
    domain: "buzzkit.dev",
    file: "buzzkit.webp",
    line: "An open source, event-based alternative to OneSignal: push on your own keys, self-hosted or hosted.",
    facts: [],
  },
  {
    href: "https://cruisesignal.app",
    name: "CruiseSignal",
    domain: "cruisesignal.app",
    file: "cruise-signal.webp",
    line: "An iOS cruise price tracker that helps you claim money back when your cruise gets cheaper after you book.",
    facts: ["$10k revenue", "<2 months", "10M+ organic views"],
  },
];

export function previewFor(href: string): Preview | undefined {
  const target = href.replace(/\/+$/, "");
  return previews.find((preview) => preview.href.replace(/\/+$/, "") === target);
}

export const experience: readonly Experience[] = [
  {
    name: "Superwall",
    role: "Design Engineer",
    href: "https://superwall.com",
    mark: { kind: "image", file: "superwall.svg" },
    period: { start: 2024, end: null },
    description: [
      "Building the monetization layer behind 12k+ apps, ~200M monthly users and 2B+ end users, from the dashboard and our canvas editor for paywalls and onboarding, to Superwall for agents, where they're written as React apps, Teleport for web checkout and a lot in between.",
    ],
  },
  {
    name: "CruiseSignal",
    role: "Founder",
    href: "https://cruisesignal.app",
    mark: { kind: "image", file: "cruise-signal.png" },
    period: { start: 2026, end: 2026 },
    description: [
      "An iOS cruise price tracker that helps you claim money back when your cruise gets cheaper after you book. Grew it from launch to $10k in revenue in under two months, on 10M+ organic views across TikTok and Instagram.",
    ],
  },
  {
    name: "Awwwards",
    role: "Young Jury Member",
    href: "https://www.awwwards.com/jury-member/chroxify",
    mark: { kind: "image", file: "awwwards.svg" },
    period: { start: 2025, end: null },
    description: [
      "Judging and celebrating the best in web design and development as a member of the Awwwards Young Jury.",
    ],
  },
  {
    name: "Open Source & Side Projects",
    role: "Independent",
    href: "https://github.com/chroxify",
    mark: { kind: "glyph", icon: "IconGithub" },
    period: { start: 2020, end: null },
    description: ["Open source tools, side projects and apps, most of them built in public on GitHub."],
  },
];

/* Newest first; home.test.ts keeps it that way. */
export const projects: readonly Project[] = [
  {
    name: "Shinsa",
    href: "https://shinsa.dev",
    year: 2026,
    badges: [],
    mark: { kind: "image", file: "shinsa.png" },
    description: ["An opinionated control plane for coding agents."],
    preview: "shinsa.webp",
  },
  {
    name: "Koe",
    href: "https://shinsa.dev/koe",
    year: 2026,
    badges: [],
    mark: { kind: "image", file: "koe.png" },
    description: ["Talk, point and paste one bundle into any agent, right from your Mac."],
    preview: "koe.webp",
  },
  {
    name: "BuzzKit",
    href: "https://buzzkit.dev",
    year: 2026,
    badges: [],
    mark: { kind: "image", file: "buzzkit.png" },
    description: ["An open source, event-based alternative to OneSignal."],
    preview: "buzzkit.webp",
  },
  {
    name: "Typefit",
    href: "https://typefit.chroxify.com",
    year: 2026,
    badges: [],
    mark: { kind: "image", file: "typefit.svg" },
    description: ["A tiny utility that automatically adjusts text to fit any web container."],
    preview: "typefit.webp",
  },
  {
    name: "Icon Museum",
    href: "https://icon.museum",
    year: 2026,
    badges: ["250+ icons"],
    mark: { kind: "image", file: "icon-museum.svg" },
    description: ["A curated gallery of beautifully designed iOS and macOS app icons."],
    preview: "icon-museum.webp",
  },
  {
    name: "Kodama",
    href: "https://kodama.sh",
    year: 2026,
    badges: [],
    mark: { kind: "image", file: "kodama.png" },
    description: ["Open-source animated avatars, a living character for any string."],
    preview: "kodama.webp",
  },
  {
    name: "Numa",
    href: "https://apps.apple.com/app/id6748286183",
    year: 2025,
    badges: [],
    mark: { kind: "image", file: "numa.png" },
    description: ["A dead-simple nutrition tracker for iOS - sometimes less is more."],
    preview: "numa.webp",
  },
  {
    name: "json.cf",
    href: "https://github.com/chroxify/json.cf",
    year: 2025,
    badges: [],
    mark: { kind: "glyph", icon: "IconGithub" },
    description: ["A lightweight, low-latency JSON config API at the edge."],
    preview: "json-cf.webp",
  },
  {
    name: "TinyQRC",
    href: "https://tinyqrc.com",
    year: 2025,
    badges: [],
    mark: { kind: "image", file: "tinyqrc.png" },
    description: ["A dead-simple, fast and free QR Code API for developers."],
    preview: "tinyqrc.webp",
  },
  {
    name: "Haptic",
    href: "https://haptic.md",
    year: 2024,
    badges: [{ stars: 1700, repo: "chroxify/haptic" }],
    mark: { kind: "image", file: "haptic.png" },
    description: ["Open source, local-first markdown note-taking app."],
    preview: "haptic.webp",
  },
  {
    name: "OTP Inbox",
    href: "https://raycast.com/chroxify/otp-inbox",
    year: 2024,
    badges: [{ installs: "1.1k+" }],
    mark: { kind: "image", file: "otp-inbox.png" },
    description: ["Raycast extension to easily view and copy email verification codes."],
    preview: "otp-inbox.webp",
  },
  {
    name: "Feedbase",
    href: "https://feedbase.app",
    year: 2023,
    badges: [{ stars: 677, repo: "chroxify/feedbase" }],
    mark: { kind: "image", file: "feedbase.png" },
    description: ["A tool for collecting feedback, sharing roadmaps, changelogs, and more."],
    preview: "feedbase.webp",
  },
  {
    name: "Supafork",
    href: "https://supafork.chroxify.com",
    year: 2023,
    badges: [{ stars: 94, repo: "chroxify/supafork" }, { award: "Best Overall Project, Supabase LW X" }],
    mark: { kind: "image", file: "supafork.png" },
    description: ["Vercel's one-click deploy button for Supabase databases."],
    preview: "supafork.webp",
  },
  {
    name: "NameGPT",
    href: "https://namegpt.chroxify.com",
    year: 2023,
    badges: [{ stars: 29, repo: "chroxify/namegpt" }],
    mark: { kind: "image", file: "namegpt.png" },
    description: ["Simple tool to generate names based on your project description."],
    preview: "namegpt.webp",
  },
  {
    name: "Sherlock Web",
    href: "https://github.com/chroxify/sherlock-web",
    year: 2021,
    badges: [],
    mark: { kind: "glyph", icon: "IconGithub" },
    description: ["Web interface for the Sherlock CLI tool."],
    preview: "sherlock-web.webp",
  },
];

export const socials: readonly Social[] = [
  { name: "Mail", href: "mailto:chroxify@gmail.com", label: "chroxify@gmail.com", icon: "IconEmail1" },
  { name: "GitHub", href: "https://github.com/chroxify", label: "chroxify", icon: "IconGithub" },
  { name: "X / Twitter", href: "https://x.com/chroxify", label: "@chroxify", icon: "IconX" },
  { name: "LinkedIn", href: "https://linkedin.com/in/chroxify", label: "chroxify", icon: "IconLinkedin" },
];

/* A job's case studies: the entries of content/work whose `company` is
   the job's name, in the order they come (newest first from the
   collection). The list is passed in so this stays free of the build's
   virtual module and testable on its own. */
export function workFor<T extends { meta: { company: string } }>(job: Pick<Experience, "name">, list: readonly T[]): T[] {
  return list.filter((entry) => entry.meta.company === job.name);
}

/* The job a case study belongs to, by the company its frontmatter names. */
export function findJob(company: string): Experience | undefined {
  return experience.find((job) => job.name === company);
}

/* The letter a monogram tile shows: the name's first letter or digit. */
export function monogram(name: string): string {
  const letter = name.match(/[\p{L}\p{N}]/u)?.[0];
  return letter ? letter.toUpperCase() : "·";
}

/* The links in a rich run, without its plain words and places. */
export function isLink(part: RichText[number]): part is InlineLink {
  return typeof part !== "string" && "href" in part;
}

/* The plain text of a rich run, for titles and accessible names. */
export function plainText(text: RichText): string {
  return text.map((part) => (typeof part === "string" ? part : part.text)).join("");
}

/* The mark of the place a link points at, so a name linked inside text
   (Superwall in the intro) carries the same mark as its row. Matches an
   experience or project by its link, ignoring a trailing slash. */
const trimSlash = (href: string) => href.replace(/\/+$/, "");

export function markFor(href: string): { name: string; mark: Mark } | undefined {
  const target = trimSlash(href);
  const match = [...experience, ...projects].find((item) => item.href && trimSlash(item.href) === target);
  return match ? { name: match.name, mark: match.mark } : undefined;
}

/* The posts the home page lists: newest first, at most `limit`, so the
   section stays a glance and /writing holds the rest. Dates are ISO, so
   they sort as text; a tie keeps the order it came in. */
/* The newest published posts, then what is coming: a draft never pushes
   a published post off the home page; drafts fill what is left of the
   limit, at most `soon` of them. */
export function latestPosts(list: readonly PostSummary[], limit = 5, soon = limit): PostSummary[] {
  const newest = (items: PostSummary[]) => items.sort((a, b) => b.date.localeCompare(a.date));
  const published = newest(list.filter((post) => !post.draft)).slice(0, Math.max(0, limit));
  const upcoming = newest(list.filter((post) => post.draft)).slice(0, Math.max(0, Math.min(soon, limit - published.length)));
  return [...published, ...upcoming];
}

/* Where a post's row links: its own page. */
export function postHref(post: Pick<PostSummary, "slug">): string {
  return `/writing/${post.slug}`;
}


/* The home page's "All N posts" link: only once there are five or more,
   since below that the home page already lists every one of them. */
export const ALL_POSTS_FROM = 5;

export function showsAllPostsLink(count: number): boolean {
  return count >= ALL_POSTS_FROM;
}
