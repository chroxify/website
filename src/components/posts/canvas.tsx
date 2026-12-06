import { type ReactNode, useMemo, useState } from "react";
import { Controls, DemoFrame, Segmented, Toggle } from "@/components/article";
import { type Answers, type Branch, edgePath, type Rect, walk } from "@/lib/case-studies";
import { cx } from "@/lib/cx";

/* The live demos in the canvas editor case study. Their rules live in
   lib/case-studies.ts, tested on their own. */

const PAGE_W = 88;
const PAGE_H = 132;

type Page = { id: string; title: string; x: number; y: number; lines: number };

/* A small onboarding: a welcome, one question, and a paywall per answer,
   with a default for anyone who skips. */
const PAGES: Page[] = [
  { id: "welcome", title: "Welcome", x: 16, y: 108, lines: 2 },
  { id: "goal", title: "Your goal", x: 160, y: 108, lines: 3 },
  { id: "focus", title: "Focus plan", x: 336, y: 24, lines: 2 },
  { id: "sleep", title: "Sleep plan", x: 336, y: 192, lines: 2 },
  { id: "paywall", title: "Paywall", x: 496, y: 108, lines: 4 },
];

const ROUTES: Record<string, Branch[]> = {
  welcome: [{ target: "goal" }],
  goal: [
    { target: "focus", label: "focus", when: (a) => a.goal === "focus" },
    { target: "sleep", label: "sleep", when: (a) => a.goal === "sleep" },
    { target: "paywall", label: "skip" },
  ],
  focus: [{ target: "paywall" }],
  sleep: [{ target: "paywall" }],
};

const byId = (id: string) => PAGES.find((page) => page.id === id)!;
const rectOf = (page: Page): Rect => ({ x: page.x, y: page.y, width: PAGE_W, height: PAGE_H });

export function RoutesDemo() {
  const [goal, setGoal] = useState<"focus" | "sleep" | "skip">("focus");
  const answers: Answers = { goal: goal === "skip" ? undefined : goal };
  const path = useMemo(() => walk("welcome", ROUTES, answers), [goal]);
  const edges = Object.entries(ROUTES).flatMap(([source, branches]) =>
    branches.map((branch) => ({ source, target: branch.target, label: branch.label })),
  );
  const onPath = (source: string, target: string) => {
    const at = path.indexOf(source);
    return at >= 0 && path[at + 1] === target;
  };
  return (
    <DemoFrame
      fill
      height={0}
      caption="The buttons only say “next”. The routes decide where next goes: the first branch whose rule holds, or the default. The highlighted line is the path this answer takes, worked out by the same function the device runs."
      controls={
        <Controls>
          <Segmented
            label="Answer"
            value={goal}
            onChange={setGoal}
            options={[
              { value: "focus", label: "Focus" },
              { value: "sleep", label: "Sleep" },
              { value: "skip", label: "Skip" },
            ]}
          />
        </Controls>
      }
    >
      <Canvas height={368}>
        {edges.map(({ source, target, label }) => {
          const from = byId(source);
          const to = byId(target);
          const others = PAGES.filter((page) => page.id !== source && page.id !== target).map(rectOf);
          const { d, label: at } = edgePath({ x: from.x + PAGE_W, y: from.y + PAGE_H / 2 }, { x: to.x, y: to.y + PAGE_H / 2 }, others);
          const active = onPath(source, target);
          return (
            <g key={`${source}-${target}`}>
              <path
                d={d}
                fill="none"
                className={cx("canvas-edge", active && "canvas-edge-active")}
                stroke={active ? "var(--sw-brand)" : "var(--sw-inactive)"}
                strokeOpacity={active ? 1 : 0.7}
                strokeWidth={active ? 2.5 : 1.5}
                strokeLinejoin="round"
              />
              {label ? <EdgePill at={at} label={label} active={active} /> : null}
            </g>
          );
        })}
        {PAGES.map((page) => (
          <PageCard key={page.id} page={page} active={path.includes(page.id)} />
        ))}
      </Canvas>
    </DemoFrame>
  );
}

/* Three pages in a row and a line from the first to the last. */
const ROW: Page[] = [
  { id: "a", title: "Welcome", x: 40, y: 34, lines: 2 },
  { id: "b", title: "Question", x: 260, y: 34, lines: 3 },
  { id: "c", title: "Paywall", x: 480, y: 34, lines: 4 },
];

export function DetourDemo() {
  const [detour, setDetour] = useState(true);
  const [a, b, c] = ROW as [Page, Page, Page];
  const hop = (from: Page, to: Page) =>
    edgePath({ x: from.x + PAGE_W, y: from.y + PAGE_H / 2 }, { x: to.x, y: to.y + PAGE_H / 2 }, [rectOf(b)], detour).d;
  return (
    <DemoFrame
      fill
      height={0}
      caption="A line that skips a page would run straight behind it, and you'd never know it was there. So it drops below every page in its way and comes back up just in front of its target."
      controls={
        <Controls>
          <Toggle label="Route around pages" checked={detour} onChange={setDetour} />
        </Controls>
      }
    >
      <Canvas height={230}>
        <path d={hop(a, b)} fill="none" stroke="var(--sw-inactive)" strokeOpacity={0.7} strokeWidth={1.5} />
        <path d={hop(b, c)} fill="none" stroke="var(--sw-inactive)" strokeOpacity={0.7} strokeWidth={1.5} />
        <path
          d={hop(a, c)}
          fill="none"
          stroke="var(--sw-brand)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          className="canvas-edge canvas-edge-active"
        />
        {ROW.map((page) => (
          <PageCard key={page.id} page={page} active />
        ))}
      </Canvas>
    </DemoFrame>
  );
}

/* The editor's canvas: its dark ground and dot grid, in Superwall's
   palette (.sw-stage in global.css). */
function Canvas({ height = 280, children }: { height?: number; children: ReactNode }) {
  return (
    <div className="sw-stage">
      <svg viewBox={`0 0 600 ${height}`} className="block h-auto w-full" aria-hidden>
        <defs>
          <pattern id="canvas-dots" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.9" fill="#ffffff" fillOpacity={0.09} />
          </pattern>
        </defs>
        <rect width="600" height={height} fill="url(#canvas-dots)" />
        {children}
      </svg>
    </div>
  );
}

/* The pill the editor draws at the middle of a branch: its rule. */
function EdgePill({ at, label, active }: { at: { x: number; y: number }; label: string; active: boolean }) {
  const width = label.length * 6 + 18;
  return (
    <g transform={`translate(${at.x - width / 2} ${at.y - 9})`} className="canvas-page">
      <rect
        width={width}
        height={18}
        rx={9}
        fill={active ? "var(--sw-brand-soft)" : "var(--sw-panel)"}
        stroke={active ? "var(--sw-brand)" : "var(--sw-border-strong)"}
        strokeOpacity={active ? 0.5 : 1}
      />
      <text x={width / 2} y={12.5} textAnchor="middle" className="canvas-label" style={{ fill: active ? "var(--sw-brand)" : undefined }}>
        {label}
      </text>
    </g>
  );
}

/* A page drawn as the editor draws it: a phone frame with a small dark
   paywall inside, its name above it. */
function PageCard({ page, active }: { page: Page; active: boolean }) {
  return (
    <g transform={`translate(${page.x} ${page.y})`}>
      <text x={2} y={-7} className="canvas-label">
        {page.title}
      </text>
      <g className="canvas-page" opacity={active ? 1 : 0.45}>
        <rect width={PAGE_W} height={PAGE_H} rx={15} fill="#000000" stroke={active ? "var(--sw-border-strong)" : "var(--sw-border)"} />
        <rect x={3} y={3} width={PAGE_W - 6} height={PAGE_H - 6} rx={12} fill="var(--sw-surface)" />
        <rect x={PAGE_W / 2 - 12} y={8} width={24} height={6} rx={3} fill="#000000" />
        <rect x={11} y={24} width={36} height={6} rx={3} fill="#ffffff" fillOpacity={0.85} />
        {Array.from({ length: page.lines }, (_, index) => (
          <rect key={index} x={11} y={38 + index * 11} width={PAGE_W - 22 - (index % 2) * 16} height={5} rx={2.5} fill="#ffffff" fillOpacity={0.14} />
        ))}
        <rect x={11} y={PAGE_H - 28} width={PAGE_W - 22} height={15} rx={7.5} fill={active ? "#3c6df0" : "var(--sw-raised)"} />
      </g>
    </g>
  );
}
