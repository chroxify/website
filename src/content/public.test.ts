import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/* The repository is public. Every tracked text file, drafts included, must
   stay free of keys and of the names of private, internal systems. */

const root = new URL("../..", import.meta.url).pathname;

const BINARY = /\.(webp|png|jpe?g|gif|ico|woff2?|ttf|otf|mp4|webm|pdf)$/i;

function trackedText(): string[] {
  return execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((path) => path && !BINARY.test(path) && path !== "bun.lock" && path !== "src/content/public.test.ts");
}

/* Shapes of real credentials: GitHub, Stripe, Slack, AWS, PEM keys, JWTs. */
const SECRET = /(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk_(live|test)_[A-Za-z0-9]{10,}|xox[bp]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{10,})/;

/* Internal systems and vendors that must not be named in public. */
const INTERNAL = /\b(os-internal|polis|sideshift|enable banking|revolut|ledger_entry)\b/i;

export function findLeaks(text: string): string[] {
  const leaks: string[] = [];
  const secret = text.match(SECRET);
  if (secret) leaks.push(secret[0]);
  const internal = text.match(INTERNAL);
  if (internal) leaks.push(internal[0]);
  return leaks;
}

/* Superwall's internal limits and timings (how long a code or a checkout
   lives, how often something polls, hit-area sizes, thresholds) must not
   appear in the case studies. A figure Superwall publishes on superwall.com
   goes in PUBLIC_FIGURES first. */
const INTERNAL_NUMBER =
  /\b\d+(?:\.\d+)?\s?(?:ms|s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?)\b|\b\d+\s?(?:by|x|×)\s?\d+\b|\b\d+\s+or\s+more\b|\b(?:after|every|within)\s+\d+\b/gi;
const PUBLIC_FIGURES: readonly string[] = [];

export function findInternalNumbers(text: string): string[] {
  return [...text.matchAll(INTERNAL_NUMBER)].map((match) => match[0]).filter((found) => !PUBLIC_FIGURES.includes(found));
}

/* The case studies' prose, and the text their demos show: quoted strings
   that read as a sentence, so code values (a 1400ms scene, a "240ms ease"
   transition, an SVG path) don't count. */
const PROSE = /(?:\b[A-Za-z]{2,}\b[^A-Za-z]+){3,}/;
const STYLE = /\d(?:px|ms)\b|cubic-bezier|var\(|^[Mm][\d\s.,-]/;
function caseStudyText(): { path: string; text: string }[] {
  return trackedText()
    .filter((path) => /^content\/work\/.+\.mdx$/.test(path) || /^src\/components\/posts\/(canvas|teleport|agents)\.tsx$/.test(path) || path === "src/lib/case-studies.ts")
    .map((path) => {
      const source = readFileSync(`${root}${path}`, "utf8");
      if (path.endsWith(".mdx")) return { path, text: source };
      const quoted = [...source.matchAll(/"([^"\n]*)"|`([^`\n]*)`/g)].map((match) => match[1] ?? match[2] ?? "")
        .filter((value) => PROSE.test(value) && !STYLE.test(value));
      return { path, text: quoted.join("\n") };
    });
}

describe("findInternalNumbers", () => {
  test("catches limits, timings, sizes and thresholds", () => {
    expect(findInternalNumbers("valid 10 minutes, used up once matched")).toEqual(["10 minutes"]);
    expect(findInternalNumbers("every 2 s for 15 s")).toEqual(["every 2", "15 s"]);
    expect(findInternalNumbers("expires, 30 minutes after it was made")).toEqual(["30 minutes"]);
    expect(findInternalNumbers("inside 40 by 40 hit areas")).toEqual(["40 by 40"]);
    expect(findInternalNumbers("with 12 or more pages")).toEqual(["12 or more"]);
    expect(findInternalNumbers("polls every 3 times")).toEqual(["every 3"]);
  });

  test("lets dates, versions, prices and public percentages through", () => {
    expect(findInternalNumbers("22 October 2026, iOS SDK 4.18.0, $9.99, Apple's proposed 15%")).toEqual([]);
  });
});

describe("findLeaks", () => {
  test("catches key shapes and internal names", () => {
    expect(findLeaks(`token ghp_${"a".repeat(30)}`)).toHaveLength(1);
    expect(findLeaks("numbers from Polis")).toEqual(["Polis"]);
    expect(findLeaks("built in os-internal")).toEqual(["os-internal"]);
  });

  test("lets ordinary prose and placeholders through", () => {
    expect(findLeaks("echo 'TINYBIRD_API_KEY=…' > .dev.vars")).toEqual([]);
    expect(findLeaks("design tokens and a policy page")).toEqual([]);
  });
});

describe("tracked files", () => {
  test("hold no keys and no internal names", () => {
    const found = trackedText().flatMap((path) =>
      findLeaks(readFileSync(`${root}${path}`, "utf8")).map((leak) => `${path}: ${leak}`),
    );
    expect(found).toEqual([]);
  });

  test("case studies quote no internal Superwall numbers", () => {
    const found = caseStudyText().flatMap(({ path, text }) => findInternalNumbers(text).map((hit) => `${path}: ${hit}`));
    expect(found).toEqual([]);
  });
});
