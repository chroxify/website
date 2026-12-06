import { describe, expect, test } from "bun:test";
import {
  activeBranch,
  type Branch,
  DETOUR_DROP,
  edgePath,
  firstSceneOf,
  relayMessages,
  stepProgress,
  TELEPORT_SCENES,
  TELEPORT_STEPS,
  toolsFor,
  walk,
} from "./case-studies";

const branches: Branch[] = [
  { target: "fallback" },
  { target: "annual", when: (a) => a.plan === "annual" },
  { target: "monthly", when: (a) => a.plan === "monthly" },
];

describe("activeBranch", () => {
  test("takes the first branch whose rule holds", () => {
    expect(activeBranch(branches, { plan: "monthly" })?.target).toBe("monthly");
  });
  test("falls back to the branch without a rule", () => {
    expect(activeBranch(branches, {})?.target).toBe("fallback");
  });
  test("has nowhere to go without branches", () => {
    expect(activeBranch([], {})).toBeUndefined();
  });
});

describe("walk", () => {
  const routes = { a: [{ target: "b" }], b: branches, annual: [{ target: "a" }] };
  test("follows the active branch out of each page", () => {
    expect(walk("a", routes, { plan: "monthly" })).toEqual(["a", "b", "monthly"]);
  });
  test("stops when a page repeats", () => {
    expect(walk("a", routes, { plan: "annual" })).toEqual(["a", "b", "annual"]);
  });
});

describe("edgePath", () => {
  const from = { x: 100, y: 50 };
  const to = { x: 400, y: 50 };
  const between = { x: 200, y: 0, width: 100, height: 120 };
  test("neighbours get one smooth step", () => {
    const { d, detoured } = edgePath(from, to, []);
    expect(detoured).toBe(false);
    expect(d).toBe("M100,50 H250 V50 H400");
  });
  test("a line that skips a page drops below it", () => {
    const { d, detoured } = edgePath(from, to, [between]);
    expect(detoured).toBe(true);
    expect(d).toContain(`V${120 + DETOUR_DROP}`);
    expect(edgePath(from, to, [between]).label.y).toBe(120 + DETOUR_DROP);
  });
  test("with detours off it goes straight through", () => {
    expect(edgePath(from, to, [between], false).detoured).toBe(false);
  });
  test("a page outside the span is not in the way", () => {
    expect(edgePath(from, to, [{ x: 450, y: 0, width: 50, height: 50 }]).detoured).toBe(false);
  });
});

describe("teleport", () => {
  test("goes to the browser once and comes back once, ending unlocked in the app", () => {
    const places = TELEPORT_SCENES.map((scene) => scene.place);
    const switches = places.filter((place, index) => index > 0 && place !== places[index - 1]);
    expect(switches).toEqual(["browser", "app"]);
    expect(TELEPORT_SCENES.at(-1)).toMatchObject({ place: "app", app: "home" });
  });
  test("the Apple Pay sheet only shows in the browser, over the checkout", () => {
    for (const scene of TELEPORT_SCENES.filter((s) => s.sheet)) expect(scene).toMatchObject({ place: "browser", web: "plan" });
  });
  test("the waiting screen is up before the app leaves", () => {
    const leave = TELEPORT_SCENES.findIndex((scene) => scene.place === "browser");
    expect(TELEPORT_SCENES[leave - 1]).toMatchObject({ place: "app", app: "waiting" });
  });
  test("the app waits the whole time the shopper is away", () => {
    for (const scene of TELEPORT_SCENES.filter((s) => s.place === "browser")) expect(scene.app).toBe("waiting");
  });
  test("every step has scenes, in order", () => {
    const steps = TELEPORT_SCENES.map((scene) => scene.step);
    expect([...steps].sort((x, y) => x - y)).toEqual(steps);
    expect(new Set(steps).size).toBe(TELEPORT_STEPS.length);
    expect(TELEPORT_SCENES[firstSceneOf(2)]).toMatchObject({ step: 2, tap: "subscribe" });
  });
  test("step progress runs from 0 to 1 through a step's scenes", () => {
    const pay = firstSceneOf(2);
    expect(stepProgress(pay, 0)).toBe(0);
    expect(stepProgress(firstSceneOf(3) - 1, 10_000)).toBe(1);
    expect(stepProgress(pay + 1, 0)).toBeGreaterThan(stepProgress(pay, 100));
    expect(stepProgress(99, 0)).toBe(0);
  });
});

describe("relay", () => {
  test("the browser speaks first and the agent ends with a result", () => {
    const messages = relayMessages(["get_selection", "update_styles"]);
    expect(messages[0]).toMatchObject({ from: "browser", label: "hello" });
    expect(messages.at(-1)).toMatchObject({ to: "agent", label: "result" });
    expect(messages.find((m) => m.label === "tools/list_changed")?.detail).toContain("2 editor tools");
  });
  test("a paired agent and the sidebar see the same tools", () => {
    const tools = ["a", "b", "c"];
    expect(toolsFor(tools, "sidebar", false)).toEqual(tools);
    expect(toolsFor(tools, "agent", true)).toEqual(tools);
    expect(toolsFor(tools, "agent", false)).toEqual([]);
  });
});
