/* The rules behind the live demos in the three Superwall case studies
   (content/work). Each is a small, simplified model of how the real
   thing decides, kept pure so it can be tested on its own. */

/* ── Canvas editor ─────────────────────────────────────────────────── */

/* A branch out of a page: where it goes, and the rule that has to hold.
   A branch without a rule is the default. */
export type Branch = { target: string; when?: (answers: Answers) => boolean; label?: string };
export type Answers = Record<string, string | undefined>;

/* Which branch a page takes: the first, in order, whose rule holds,
   otherwise the first one without a rule. The canvas highlights the line
   this picks and the device follows it, because both ask this one
   function. */
export function activeBranch(branches: readonly Branch[], answers: Answers): Branch | undefined {
  return branches.find((branch) => branch.when?.(answers)) ?? branches.find((branch) => !branch.when);
}

/* Walks the flow from its first page, following the active branch out of
   each page, until a page has nowhere to go or a page repeats. */
export function walk(start: string, routes: Readonly<Record<string, readonly Branch[]>>, answers: Answers): string[] {
  const path = [start];
  for (;;) {
    const next = activeBranch(routes[path.at(-1)!] ?? [], answers);
    if (!next || path.includes(next.target)) return path;
    path.push(next.target);
  }
}

export type Rect = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };

/* How far a detour drops below the lowest page in its way, and how far it
   steps out of its source and in front of its target. */
export const DETOUR_DROP = 32;
export const DETOUR_STEP = 20;

/* The line from one page's right edge to another's left edge. Pages next
   to each other get one smooth step; a line that would pass behind a page
   it skips drops below every page in the way and comes back up just in
   front of its target, so it never hides behind one. */
export function edgePath(
  from: Point,
  to: Point,
  obstacles: readonly Rect[],
  detour = true,
): { d: string; detoured: boolean; label: Point } {
  const blocking = obstacles.filter((rect) => rect.x > from.x && rect.x + rect.width < to.x);
  if (detour && blocking.length > 0) {
    const y = Math.max(...blocking.map((rect) => rect.y + rect.height)) + DETOUR_DROP;
    const outX = from.x + DETOUR_STEP;
    const inX = to.x - DETOUR_STEP;
    return { d: `M${from.x},${from.y} H${outX} V${y} H${inX} V${to.y} H${to.x}`, detoured: true, label: { x: (outX + inX) / 2, y } };
  }
  const midX = (from.x + to.x) / 2;
  return { d: `M${from.x},${from.y} H${midX} V${to.y} H${to.x}`, detoured: false, label: { x: (midX + to.x) / 2, y: to.y } };
}

/* ── Teleport ──────────────────────────────────────────────────────── */

/* One beat of the Teleport walkthrough, after Superwall's own Teleport
   example: which app is on screen, what the app and Safari show, the Apple
   Pay sheet if it's up, and the button about to be tapped. */
export type TeleportScene = {
  ms: number;
  step: number;
  place: "app" | "browser";
  app: "start" | "plans" | "waiting" | "home";
  web: "loading" | "plan" | "done";
  sheet?: "ready" | "processing" | "finishing" | "done";
  tap?: "start" | "plan" | "subscribe" | "pay" | "return";
};

export const TELEPORT_SCENES: readonly TeleportScene[] = [
  { ms: 1400, step: 0, place: "app", app: "start", web: "loading" },
  { ms: 450, step: 0, place: "app", app: "start", web: "loading", tap: "start" },
  { ms: 1500, step: 0, place: "app", app: "plans", web: "loading" },
  { ms: 450, step: 0, place: "app", app: "plans", web: "loading", tap: "plan" },
  { ms: 650, step: 1, place: "app", app: "waiting", web: "loading" },
  { ms: 900, step: 1, place: "browser", app: "waiting", web: "loading" },
  { ms: 1700, step: 1, place: "browser", app: "waiting", web: "plan" },
  { ms: 450, step: 2, place: "browser", app: "waiting", web: "plan", tap: "subscribe" },
  { ms: 1500, step: 2, place: "browser", app: "waiting", web: "plan", sheet: "ready" },
  { ms: 450, step: 2, place: "browser", app: "waiting", web: "plan", sheet: "ready", tap: "pay" },
  { ms: 700, step: 2, place: "browser", app: "waiting", web: "plan", sheet: "processing" },
  { ms: 900, step: 2, place: "browser", app: "waiting", web: "plan", sheet: "finishing" },
  { ms: 900, step: 2, place: "browser", app: "waiting", web: "plan", sheet: "done" },
  { ms: 1700, step: 3, place: "browser", app: "waiting", web: "done" },
  { ms: 450, step: 3, place: "browser", app: "waiting", web: "done", tap: "return" },
  { ms: 900, step: 4, place: "app", app: "waiting", web: "done" },
  { ms: 3200, step: 4, place: "app", app: "home", web: "done" },
];

/* The walkthrough's steps, each with the SDK event it ends in, if any. */
export const TELEPORT_STEPS: readonly { label: string; caption: string; event?: string }[] = [
  { label: "Choose in the app", caption: "The shopper picks a plan in the app. The checkout was prepared when the paywall opened." },
  {
    label: "Teleport",
    caption: "The waiting screen goes up before the app leaves, then Safari opens the checkout page with that plan already chosen.",
    event: "teleport_open",
  },
  { label: "Pay", caption: "Apple Pay through Stripe, on a page of the same paywall." },
  {
    label: "Return",
    caption: "Return to App is a universal link on another domain, so iOS opens the app without asking.",
    event: "teleport_return",
  },
  {
    label: "Unlocked",
    caption: "The app redeems the purchase and closes the paywall, the way an App Store purchase would.",
    event: "transaction_complete",
  },
];

/* The first scene of each step, so a step can be picked. */
export function firstSceneOf(step: number, scenes: readonly TeleportScene[] = TELEPORT_SCENES): number {
  return scenes.findIndex((scene) => scene.step === step);
}

/* How far through its step the walkthrough is, from 0 to 1, given the
   scene it's in and the time spent in that scene. */
export function stepProgress(index: number, elapsed: number, scenes: readonly TeleportScene[] = TELEPORT_SCENES): number {
  const scene = scenes[index];
  if (!scene) return 0;
  const inStep = scenes.filter((other) => other.step === scene.step);
  const total = inStep.reduce((sum, other) => sum + other.ms, 0);
  const before = scenes.slice(0, index).filter((other) => other.step === scene.step).reduce((sum, other) => sum + other.ms, 0);
  return Math.min(1, Math.max(0, (before + Math.min(elapsed, scene.ms)) / total));
}

/* ── Superwall for agents ──────────────────────────────────────────── */

export type Party = "agent" | "gateway" | "relay" | "browser";

/* One message on the wire between the coding agent and the open editor. */
export type RelayMessage = { from: Party; to: Party; label: string; detail: string };

/* A pairing and one tool call, as the parties see it. The browser
   introduces itself and its tools first; the agent only meets them once
   it pairs. */
export function relayMessages(tools: readonly string[], call = tools[0] ?? "get_selection"): RelayMessage[] {
  return [
    { from: "browser", to: "relay", label: "hello", detail: `the editor opens a session and lists its ${tools.length} tools` },
    { from: "agent", to: "gateway", label: "attach_editor_session", detail: "the agent pastes the pairing code" },
    { from: "gateway", to: "relay", label: "claim", detail: "the code matches, and is used up" },
    { from: "gateway", to: "agent", label: "tools/list_changed", detail: `${tools.length} editor tools appear as MCP tools` },
    { from: "agent", to: "gateway", label: call, detail: "the agent calls an editor tool" },
    { from: "relay", to: "browser", label: "tool_call", detail: "the browser runs it against the open paywall" },
    { from: "browser", to: "relay", label: "tool_result", detail: "and sends back what happened" },
    { from: "gateway", to: "agent", label: "result", detail: "the agent sees the change" },
  ];
}

/* The tools each chat can use. Both read the same list from the open
   editor, so a tool added to it reaches the sidebar chat and every paired
   agent at once. */
export function toolsFor(editorTools: readonly string[], chat: "sidebar" | "agent", paired: boolean): readonly string[] {
  if (chat === "agent" && !paired) return [];
  return editorTools;
}
