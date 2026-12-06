import { describe, expect, test } from "bun:test";
import { createLocationStore, type LocationEnv, PRELOAD_WAIT_MS } from "./view-transition";

function setup(overrides: Partial<LocationEnv> = {}) {
  let url = "/";
  const log: string[] = [];
  let pending: (() => Promise<void>) | null = null;
  const env: LocationEnv = {
    read: () => url,
    start: (update) => {
      log.push("start");
      pending = update;
    },
    reducedMotion: () => false,
    hidden: () => false,
    preload: async (path) => {
      log.push(`preload ${path}`);
    },
    flush: (fn) => {
      log.push("flush");
      fn();
    },
    wait: () => new Promise(() => {}),
    ...overrides,
  };
  const store = createLocationStore(env);
  const seen: string[] = [];
  store.subscribe(() => seen.push(store.getSnapshot()));
  return {
    store,
    log,
    seen,
    go(path: string) {
      url = path;
      store.onChange();
    },
    goKind(path: string, kind: "push" | "pop" | "replace") {
      url = path;
      store.onChange(kind);
    },
    async finish() {
      const update = pending;
      pending = null;
      await update?.();
    },
  };
}

describe("createLocationStore", () => {
  test("a new path runs inside a view transition, after its body loads", async () => {
    const t = setup();
    t.go("/writing/a");
    expect(t.log).toEqual(["start"]);
    expect(t.store.getSnapshot()).toBe("/");
    await t.finish();
    expect(t.log).toEqual(["start", "preload /writing/a", "flush"]);
    expect(t.store.getSnapshot()).toBe("/writing/a");
    expect(t.seen).toEqual(["/writing/a"]);
  });

  test("the same path, such as a hash or search change, starts nothing", () => {
    const t = setup();
    t.go("/");
    expect(t.log).toEqual([]);
    expect(t.seen).toEqual([]);
  });

  test("commits at once without the API, under reduced motion and in a hidden tab", () => {
    for (const overrides of [{ start: undefined }, { reducedMotion: () => true }, { hidden: () => true }]) {
      const t = setup(overrides);
      t.go("/crafts");
      expect(t.log).not.toContain("start");
      expect(t.store.getSnapshot()).toBe("/crafts");
      expect(t.seen).toEqual(["/crafts"]);
    }
  });

  test("a slow body does not hold the page past the wait", async () => {
    const waits: number[] = [];
    const t = setup({
      preload: () => new Promise(() => {}),
      wait: async (ms) => {
        waits.push(ms);
      },
    });
    t.go("/writing/slow");
    await t.finish();
    expect(waits).toEqual([PRELOAD_WAIT_MS]);
    expect(t.store.getSnapshot()).toBe("/writing/slow");
  });

  test("a body that fails to load still navigates", async () => {
    const t = setup({ preload: () => Promise.reject(new Error("gone")) });
    t.go("/writing/b");
    await t.finish();
    expect(t.store.getSnapshot()).toBe("/writing/b");
  });

  test("when a second navigation lands during the wait, the newest path wins", async () => {
    const t = setup();
    t.go("/writing/a");
    const first = t.finish();
    t.go("/crafts");
    await first;
    expect(t.store.getSnapshot()).toBe("/crafts");
    await t.finish();
    expect(t.seen).toEqual(["/crafts"]);
  });

  test("an unsubscribed listener hears nothing", async () => {
    const t = setup({ start: undefined });
    const heard: string[] = [];
    const stop = t.store.subscribe(() => heard.push("x"));
    stop();
    t.go("/crafts");
    expect(heard).toEqual([]);
  });
});

describe("createLocationStore and scroll", () => {
  function withScroll() {
    const calls: string[] = [];
    const t = setup({
      scroll: {
        leave: () => calls.push("leave"),
        arrive: (kind) => calls.push(`arrive ${kind}`),
        retag: () => calls.push("retag"),
      },
    });
    return { t, calls };
  }

  test("saves the page it leaves before the transition, and places the next after it is drawn", async () => {
    const { t, calls } = withScroll();
    t.go("/writing/a");
    expect(calls).toEqual(["leave"]);
    await t.finish();
    expect(calls).toEqual(["leave", "arrive push"]);
  });

  test("back and forward arrive as a pop, so the saved place comes back", async () => {
    const { t, calls } = withScroll();
    t.go("/crafts/folder");
    await t.finish();
    calls.length = 0;
    t.goKind("/", "pop");
    await t.finish();
    expect(calls).toEqual(["leave", "arrive pop"]);
  });

  test("a replace re-tags the entry, and the same path leaves scroll alone", () => {
    const { t, calls } = withScroll();
    t.goKind("/", "replace");
    expect(calls).toEqual(["retag"]);
  });
});
