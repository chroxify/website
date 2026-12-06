import { describe, expect, test } from "bun:test";
import { createScrollMemory, MAX_ENTRIES } from "./scroll-memory";

/* A small history: a stack of states and an index, as the browser keeps. */
function setup(initialState: unknown = null, stored?: string) {
  const states: unknown[] = [initialState];
  let index = 0;
  let y = 0;
  const scrolls: number[] = [];
  const store = new Map<string, string>(stored ? [["scroll-memory", stored]] : []);
  const history = {
    get state() {
      return states[index];
    },
    replaceState(data: unknown) {
      states[index] = data;
    },
  };
  const memory = createScrollMemory({
    history,
    scrollY: () => y,
    scrollTo: (to) => {
      y = to;
      scrolls.push(to);
    },
    storage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => void store.set(key, value) },
  });
  return {
    memory,
    store,
    scrolls,
    states,
    scrollTo(to: number) {
      y = to;
    },
    get y() {
      return y;
    },
    /* A link: leave, push a new entry with no state, arrive. */
    push() {
      memory.leave();
      states.splice(index + 1);
      states.push(null);
      index += 1;
      memory.arrive("push");
    },
    back() {
      memory.leave();
      index -= 1;
      memory.arrive("pop");
    },
    forward() {
      memory.leave();
      index += 1;
      memory.arrive("pop");
    },
  };
}

describe("createScrollMemory", () => {
  test("tags the entry it starts on, keeping the state already there", () => {
    const t = setup({ from: "router" });
    expect(t.states[0]).toEqual({ from: "router", scrollId: t.memory.current });
  });

  test("a link starts the next page at the top", () => {
    const t = setup();
    t.scrollTo(900);
    t.push();
    expect(t.y).toBe(0);
    expect(t.states[1]).toEqual({ scrollId: t.memory.current });
  });

  test("back returns to where the page was left, and forward to its own place", () => {
    const t = setup();
    t.scrollTo(1240);
    t.push();
    t.scrollTo(300);
    t.back();
    expect(t.y).toBe(1240);
    t.forward();
    expect(t.y).toBe(300);
  });

  test("an entry it never saw (no id) opens at the top", () => {
    const t = setup();
    t.memory.leave();
    t.states.push({ unrelated: true });
    t.memory.arrive("pop");
    expect(t.y).toBe(0);
  });

  test("retag gives back an id a router's replaceState dropped", () => {
    const t = setup();
    const id = t.memory.current;
    t.states[0] = null;
    t.memory.retag();
    expect(t.states[0]).toEqual({ scrollId: id });
  });

  test("positions survive a reload through storage", () => {
    const first = setup();
    first.scrollTo(640);
    const id = first.memory.current;
    first.memory.leave();
    const raw = first.store.get("scroll-memory");
    const reloaded = setup({ scrollId: id }, raw);
    expect(reloaded.memory.positionOf(id)).toBe(640);
  });

  test("a reload returns to the place saved as the page unloaded", () => {
    const first = setup();
    first.scrollTo(1200);
    first.memory.leave(); /* pagehide */
    const reloaded = setup(first.states[0], first.store.get("scroll-memory"));
    expect(reloaded.memory.resumeTarget()).toBe(1200);
  });

  test("resumeTarget leaves a #hash to the browser and an unknown entry at the top", () => {
    const first = setup();
    first.scrollTo(900);
    first.memory.leave();
    const withHash = setup(first.states[0], first.store.get("scroll-memory"));
    expect(withHash.memory.resumeTarget("#marble")).toBeUndefined();
    expect(setup().memory.resumeTarget()).toBeUndefined();
  });

  test("bad storage is ignored, and only the newest entries are kept", () => {
    const broken = setup(null, "{not json");
    expect(broken.memory.positionOf("x")).toBeUndefined();
    const t = setup();
    const ids: string[] = [];
    for (let i = 0; i < MAX_ENTRIES + 5; i += 1) {
      ids.push(t.memory.current);
      t.scrollTo(i + 1);
      t.push();
    }
    expect(t.memory.positionOf(ids[0] ?? "")).toBeUndefined();
    expect(t.memory.positionOf(ids.at(-1) ?? "")).toBe(MAX_ENTRIES + 5);
  });
});
