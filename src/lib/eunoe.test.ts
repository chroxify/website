import { describe, expect, test } from "bun:test";
import {
  CUT_TO,
  countEvents,
  FOLD_AT,
  KEEP_RECENT,
  keepEvidence,
  keywords,
  recall,
  scoreLine,
  simulate,
  TURN_TALK,
  TURN_TOOLS,
  WINDOW,
} from "./eunoe";

describe("simulate", () => {
  test("compaction lands around turn 50 and forgets everything before it", () => {
    const points = simulate(120, "compact");
    const first = points.find((point) => point.event === "compact");
    expect(first?.turn).toBeGreaterThanOrEqual(45);
    expect(first?.turn).toBeLessThanOrEqual(55);
    expect(first?.remembered).toBe(0);
    expect(countEvents(points, "compact")).toBe(2);
  });

  test("folding never compacts and keeps every turn's words for hundreds of turns", () => {
    const points = simulate(300, "fold");
    expect(countEvents(points, "compact")).toBe(0);
    expect(countEvents(points, "fold")).toBeGreaterThan(10);
    expect(points.at(-1)?.remembered).toBe(300);
    expect(Math.max(...points.map((point) => point.context))).toBeLessThan(WINDOW);
  });

  test("a fold happens once older tool output reaches the threshold", () => {
    const points = simulate(40, "fold");
    const first = points.find((point) => point.event === "fold")!;
    expect((first.turn - KEEP_RECENT) * TURN_TOOLS).toBeGreaterThanOrEqual(FOLD_AT);
    expect((first.turn - 1 - KEEP_RECENT) * TURN_TOOLS).toBeLessThan(FOLD_AT);
    /* Right after a fold only the last three turns are whole. */
    expect(first.context).toBeLessThan((KEEP_RECENT + 1) * (TURN_TALK + TURN_TOOLS) + first.turn * 1_000);
  });

  test("a very long session cuts back to about 300k at the window", () => {
    const points = simulate(1_200, "fold");
    const cut = points.find((point) => point.event === "cut");
    expect(cut).toBeDefined();
    expect(cut!.context).toBeLessThanOrEqual(CUT_TO);
    expect(cut!.remembered).toBeLessThan(cut!.turn);
  });
});

describe("evidence", () => {
  test("errors and ids outrank progress noise", () => {
    expect(scoreLine("Error: ECONNREFUSED 127.0.0.1:5432")).toBeGreaterThan(scoreLine("Compiling 42 modules"));
    expect(scoreLine("=========")).toBe(0);
    expect(scoreLine("  45% |█████     |")).toBe(0);
    expect(scoreLine("Deployed dpl_9fK2xQ7a to production")).toBeGreaterThan(0);
  });

  test("keeps the best lines under the cap, never over it", () => {
    const lines = ["noise", "Error: build failed with exit code 1", "ok", "Deployed dpl_9fK2xQ7a", "more noise"];
    const kept = keepEvidence(lines, 60);
    expect(kept.has(1)).toBe(true);
    const used = [...kept].reduce((sum, index) => sum + lines[index]!.length + 1, 0);
    expect(used).toBeLessThanOrEqual(60);
    expect(kept.has(0)).toBe(false);
  });
});

describe("recall", () => {
  const history = [
    { turn: 4, text: "We decided against Redis: the queue lives in Durable Objects." },
    { turn: 12, text: "Deploy failed: error code E1101 on the migrations step." },
    { turn: 31, text: "Rule: never commit without asking." },
  ];

  test("finds the line a new message is about", () => {
    expect(recall("why did the deploy fail?", history)[0]?.turn).toBe(12);
    expect(recall("should we add redis?", history)[0]?.turn).toBe(4);
  });

  test("ignores stop words and short words", () => {
    expect(keywords("what is the error")).toEqual(["error"]);
    expect(recall("what is it", history)).toEqual([]);
  });
});
