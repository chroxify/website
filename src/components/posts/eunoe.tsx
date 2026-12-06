import { type ReactNode, useId, useMemo, useState } from "react";
import { Controls, DemoFrame, Segmented, Slider, Toggle } from "@/components/article";
import { cx } from "@/lib/cx";
import {
  countEvents,
  FOLD_AT,
  type HistoryLine,
  keepEvidence,
  type Mode,
  recall,
  scoreLine,
  simulate,
} from "@/lib/eunoe";

/* The live demos in "Compaction is the wrong fix for long Claude Code
   sessions". Their rules live in lib/eunoe.ts, tested on their own. */

function tokens(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count % 1_000_000 ? 2 : 0)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}k`;
  return String(count);
}

/* One finished turn, whole or folded. */
const TOOL_CALLS = [
  { name: "Read", arg: "src/billing/webhook.ts", size: 2_400 },
  { name: "Grep", arg: '"invoice.paid" src/', size: 900 },
  { name: "Bash", arg: "bun test src/billing", size: 3_100, evidence: "✗ webhook › retries on 409 (expected 2 calls, got 1)" },
  { name: "Edit", arg: "src/billing/webhook.ts", size: 600 },
  { name: "Bash", arg: "bun test src/billing", size: 1_300, evidence: "14 pass · 0 fail" },
];

export function FoldDemo() {
  const [folded, setFolded] = useState(false);
  const toolTokens = TOOL_CALLS.reduce((sum, call) => sum + call.size, 0);
  const total = folded ? 700 : 9_000;
  return (
    <DemoFrame
      fill
      height={0}
      caption="The same turn, whole and folded. Your message and Claude's final reply stay; reads, greps and edits go, and test output keeps only the lines that matter."
      controls={
        <Controls>
          <Toggle label="Folded" checked={folded} onChange={setFolded} />
          <span className="ml-auto font-mono text-2xs text-fg-3 tabular-nums">≈ {tokens(total)} tokens</span>
        </Controls>
      }
    >
      <div className="flex flex-col gap-2 text-xs">
        <Bubble who="You">The webhook retry test is flaky, can you fix it?</Bubble>
        {/* No flex gap: a folded row shrinks to nothing, and a gap beside
            it would stay, piling space above the rows that remain. Each row
            carries its own padding instead. */}
        <div className="flex flex-col pl-3">
          {TOOL_CALLS.map((call, index) => {
            const keep = Boolean(call.evidence);
            const gone = folded && !keep;
            return (
              <div
                key={index}
                className={cx(
                  "fold-row grid font-mono text-2xs transition-[grid-template-rows,opacity] duration-(--duration-move)",
                  gone ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
                )}
                aria-hidden={gone}
              >
                <div className="overflow-hidden">
                  <div className="flex items-baseline gap-2 py-1">
                    <span className="text-fg-3">{call.name}</span>
                    <span className="min-w-0 flex-1 truncate text-fg-2">{folded ? call.evidence : call.arg}</span>
                    {!folded ? <span className="text-fg-2 tabular-nums">{tokens(call.size)}</span> : null}
                  </div>
                </div>
              </div>
            );
          })}
          {!folded ? (
            <span className="py-1 font-mono text-2xs text-fg-2">tool output · {tokens(toolTokens)} of {tokens(9_000)}</span>
          ) : null}
        </div>
        <Bubble who="Claude">
          The retry ran once because the 409 branch returned before rescheduling. I moved the reschedule above the
          early return and added a test for two 409s in a row. All 14 billing tests pass.
        </Bubble>
      </div>
    </DemoFrame>
  );
}

function Bubble({ who, children }: { who: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-nested bg-bg-1 px-3 py-2 shadow-hairline corner-squircle">
      <span className="text-2xs text-fg-2">{who}</span>
      <p className="text-fg-3 text-pretty">{children}</p>
    </div>
  );
}

/* A whole session, compacted or folded, turn by turn. */
const TURNS = 300;
const CHART_W = 600;
const CHART_H = 160;
/* The chart tops out at 500k so both lines fill it; the window is 1M. */
const CHART_MAX = 500_000;

export function SessionDemo() {
  const [turn, setTurn] = useState(120);
  const [mode, setMode] = useState<Mode>("fold");
  const runs = useMemo(() => ({ compact: simulate(TURNS, "compact"), fold: simulate(TURNS, "fold") }), []);
  const run = runs[mode];
  const point = run[turn - 1]!;
  const path = (points: typeof run) =>
    points
      .map((p, index) => `${index ? "L" : "M"}${((p.turn - 1) / (TURNS - 1)) * CHART_W},${CHART_H - (p.context / CHART_MAX) * CHART_H}`)
      .join(" ");
  const x = ((turn - 1) / (TURNS - 1)) * CHART_W;
  const events = mode === "compact" ? countEvents(run.slice(0, turn), "compact") : countEvents(run.slice(0, turn), "fold");
  return (
    <DemoFrame
      fill
      height={0}
      caption={`Tokens in context over ${TURNS} turns. Compaction swaps everything for a summary; folding shrinks old turns in steps, once their tool output reaches ${tokens(FOLD_AT)}, and keeps every turn's words.`}
      controls={
        <Controls>
          <Segmented
            label="Mode"
            hideLabel
            value={mode}
            onChange={setMode}
            options={[
              { value: "compact", label: "Compaction" },
              { value: "fold", label: "eunoe" },
            ]}
          />
          <Slider label="Turn" value={turn} min={1} max={TURNS} onChange={setTurn} />
        </Controls>
      }
    >
      <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="h-40 w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
        <path
          d={path(runs.compact)}
          fill="none"
          vectorEffect="non-scaling-stroke"
          stroke={mode === "compact" ? "var(--fg-3)" : "var(--fg-a2)"}
          strokeWidth={1.5}
        />
        <path
          d={path(runs.fold)}
          fill="none"
          vectorEffect="non-scaling-stroke"
          stroke={mode === "fold" ? "var(--primary-4)" : "var(--fg-a2)"}
          strokeWidth={1.5}
        />
        <line x1={x} x2={x} y1={0} y2={CHART_H} stroke="var(--fg-a3)" vectorEffect="non-scaling-stroke" />
      </svg>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-xs">
        <Stat label="In context" value={tokens(point.context)} />
        <Stat label={mode === "compact" ? "Compactions" : "Folds"} value={String(events)} />
        <Stat label="Turns it still knows" value={`${point.remembered} of ${turn}`} />
      </dl>
    </DemoFrame>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-2xs text-fg-2">{label}</dt>
      <dd className="font-mono text-fg-4 tabular-nums">{value}</dd>
    </div>
  );
}

/* Evidence: what survives of a long command's output. */
const DEPLOY_LOG = [
  "$ bun run deploy",
  "> wrangler deploy --env production",
  "",
  " ⛅️ wrangler 4.12.0",
  "-------------------",
  "Total Upload: 412.36 KiB / gzip: 98.11 KiB",
  "  12% |███          |",
  "  64% |████████     |",
  " 100% |█████████████|",
  "Worker Startup Time: 14 ms",
  "Your worker has access to the following bindings:",
  "- D1 Databases: DB (prod-main)",
  "- Queues: EVENTS (events-prod)",
  "Uploaded api-prod (3.21 sec)",
  "warning: compatibility_date is older than 90 days",
  "Deployed api-prod triggers (0.84 sec)",
  "  https://api.example.workers.dev",
  "Current Version ID: 7c1f9e2a-41b8-4d0e-9a6f-0e3d5b2c8f11",
  "",
  "$ bun run migrate:prod",
  "Applying 0042_add_invoice_index.sql",
  "Error: D1_ERROR: index invoice_status_idx already exists, exit code 1",
];

export function EvidenceDemo() {
  const [cap, setCap] = useState(320);
  const kept = useMemo(() => keepEvidence(DEPLOY_LOG, cap), [cap]);
  const used = [...kept].reduce((sum, index) => sum + DEPLOY_LOG[index]!.length + 1, 0);
  return (
    <DemoFrame
      fill
      height={0}
      caption="Each line is scored on its own: errors, ids, URLs and exit codes rank high, progress bars and banners score nothing. The best lines are kept word for word until the cap; eunoe's cap is about 4,000 characters a turn."
      controls={
        <Controls>
          <Slider label="Cap" value={cap} min={80} max={800} step={20} onChange={setCap} format={(v) => `${v} ch`} />
          <span className="font-mono text-2xs text-fg-3 tabular-nums">
            {kept.size} lines · {used} ch
          </span>
        </Controls>
      }
    >
      <pre className="overflow-x-auto font-mono text-2xs leading-5">
        {DEPLOY_LOG.map((line, index) => (
          <div
            key={index}
            className={cx(
              "flex gap-3 rounded-inline px-1.5 transition-colors duration-(--duration-state)",
              kept.has(index) ? "bg-primary-a1 text-fg-4" : "text-fg-2 opacity-60",
            )}
          >
            <span className="w-4 shrink-0 text-right text-fg-2 tabular-nums">{scoreLine(line) || ""}</span>
            <span className="whitespace-pre">{line || " "}</span>
          </div>
        ))}
      </pre>
    </DemoFrame>
  );
}

/* Recall: a new message brings back the lines it is about. */
const HISTORY: HistoryLine[] = [
  { turn: 6, text: "We ruled out Redis for the queue: Durable Objects keep it per tenant and cost nothing idle." },
  { turn: 14, text: "Rule: prices are stored in cents as integers, never floats." },
  { turn: 23, text: "Staging deploy failed: D1_ERROR index invoice_status_idx already exists, exit code 1." },
  { turn: 37, text: "Stripe webhook secret lives in STRIPE_WEBHOOK_SECRET, set with wrangler secret put." },
  { turn: 52, text: "Current Version ID: 7c1f9e2a-41b8-4d0e-9a6f-0e3d5b2c8f11 (api-prod)." },
  { turn: 64, text: "Decided: invoices are soft-deleted with deleted_at, never removed." },
  { turn: 71, text: "bun test src/billing: 14 pass, 0 fail after the 409 retry fix." },
];
const PROMPTS = ["Why did the invoice migration fail?", "Should we move the queue to Redis?", "Store the new discount as a float"];

export function RecallDemo() {
  const id = useId();
  const [query, setQuery] = useState(PROMPTS[0]!);
  const hits = useMemo(() => recall(query, HISTORY), [query]);
  return (
    <DemoFrame
      fill
      height={0}
      caption="Plain keyword matching over everything the session said and ran, pinned to your new message so it never touches the cached prefix. The real thing runs locally in about 6 ms."
      controls={
        <div className="flex flex-wrap gap-1.5">
          {PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setQuery(prompt)}
              className={cx(
                "cursor-pointer rounded-pill px-2.5 py-1 text-2xs shadow-hairline transition-colors",
                prompt === query ? "bg-bg-3 text-fg-4" : "text-fg-2 hover:bg-bg-2 hover:text-fg-3",
              )}
            >
              {prompt}
            </button>
          ))}
        </div>
      }
    >
      <label htmlFor={id} className="sr-only">
        Your next message
      </label>
      <input
        id={id}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        placeholder="Type your next message"
        className="w-full rounded-nested bg-bg-1 px-3 py-2 text-xs text-fg-4 shadow-hairline outline-none corner-squircle placeholder:text-fg-2 focus-visible:shadow-[0_0_0_1px_var(--primary-a3)]"
      />
      <div className="mt-3 flex min-h-28 flex-col gap-1.5">
        <span className="text-2xs text-fg-2">{hits.length ? "Brought back into your message" : "Nothing to bring back"}</span>
        {hits.map((hit) => (
          <div key={hit.turn} className="flex gap-3 font-mono text-2xs">
            <span className="w-14 shrink-0 text-fg-2 tabular-nums">turn {hit.turn}</span>
            <span className="text-fg-3">{hit.text}</span>
          </div>
        ))}
      </div>
    </DemoFrame>
  );
}

/* The benchmark: 24 sessions, 600 planted facts, exact answers. */
type Metric = "recall" | "time" | "retained";
const BENCH: { label: string; recall?: number; time?: number; retained?: number; note?: string }[] = [
  { label: "Compaction", recall: 70, time: 53, retained: 33, note: "said “I don't know” 172 times" },
  { label: "Transcript only", recall: 99, time: 88, note: "23 lookups a session, 4× the tokens" },
  { label: "eunoe", recall: 99, time: 39, retained: 94, note: "one lookup every ten sessions" },
];
const METRICS: Record<Metric, { label: string; unit: string; max: number; caption: string }> = {
  recall: { label: "Recall", unit: "%", max: 100, caption: "Planted facts answered with the exact expected value." },
  time: { label: "Time", unit: "s", max: 100, caption: "Average seconds per session. Lower is better." },
  retained: {
    label: "Near the cut",
    unit: "%",
    max: 100,
    caption: "Across 27 cut points from real sessions: how much of the last few turns before the cut survived.",
  },
};

export function BenchmarkDemo() {
  const [metric, setMetric] = useState<Metric>("recall");
  const info = METRICS[metric];
  const rows = BENCH.filter((row) => row[metric] != null);
  return (
    <DemoFrame
      fill
      height={0}
      caption={info.caption}
      controls={
        <Controls>
          <Segmented
            label="Metric"
            hideLabel
            value={metric}
            onChange={setMetric}
            options={(Object.keys(METRICS) as Metric[]).map((value) => ({ value, label: METRICS[value].label }))}
          />
        </Controls>
      }
    >
      <div className="flex flex-col gap-3">
        {rows.map((row) => {
          const value = row[metric]!;
          return (
            <div key={row.label} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-xs">
              <span className={row.label === "eunoe" ? "text-fg-4" : "text-fg-3"}>{row.label}</span>
              <span className="h-2 overflow-hidden rounded-pill bg-bg-3">
                <span
                  className={cx(
                    "block h-full rounded-pill transition-[width] duration-(--duration-sheet) ease-(--ease-out)",
                    row.label === "eunoe" ? "bg-primary-4" : "bg-fg-2",
                  )}
                  style={{ width: `${(value / info.max) * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-fg-4 tabular-nums">
                {value}
                {info.unit}
              </span>
              {row.note ? <span className="col-start-2 -mt-2 text-2xs text-fg-2">{row.note}</span> : null}
            </div>
          );
        })}
      </div>
    </DemoFrame>
  );
}
