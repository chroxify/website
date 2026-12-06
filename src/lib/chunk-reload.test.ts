import { describe, expect, test } from "bun:test";
import { claimReload, loadOrRecover, RELOAD_WINDOW_MS, type ReloadStore, startPrerendered } from "./chunk-reload";

function memory(): ReloadStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

describe("claimReload", () => {
  test("allows the first reload of a path and refuses a second within the window", () => {
    const store = memory();
    expect(claimReload("/writing/a", store, 1_000)).toBe(true);
    expect(claimReload("/writing/a", store, 1_000 + RELOAD_WINDOW_MS - 1)).toBe(false);
  });

  test("allows it again once the window has passed, as after a later deploy", () => {
    const store = memory();
    claimReload("/writing/a", store, 1_000);
    expect(claimReload("/writing/a", store, 1_000 + RELOAD_WINDOW_MS)).toBe(true);
  });

  test("a different path gets its own reload", () => {
    const store = memory();
    claimReload("/writing/a", store, 1_000);
    expect(claimReload("/crafts/folder", store, 1_001)).toBe(true);
  });

  test("never reloads when storage throws, since nothing could stop a loop", () => {
    const blocked: ReloadStore = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(claimReload("/", blocked, 1)).toBe(false);
  });

  test("ignores a mark it cannot read", () => {
    const store = memory();
    store.data.set("chunk-reload", "{not json");
    expect(claimReload("/", store, 1)).toBe(true);
  });
});

describe("loadOrRecover", () => {
  test("hands back the module when the chunk loads", async () => {
    expect(await loadOrRecover(async () => 42, () => true)).toEqual({ status: "ready", value: 42 });
  });

  test("reloads when the chunk is missing and a reload is allowed", async () => {
    const missing = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"));
    expect(await loadOrRecover(missing, () => true)).toEqual({ status: "reloading" });
  });

  test("says failed when the reload was already used, so the page can offer one", async () => {
    const missing = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"));
    expect(await loadOrRecover(missing, () => false)).toEqual({ status: "failed" });
  });
});

describe("startPrerendered", () => {
  test("hydrates once the body has loaded", async () => {
    let hydrated = 0;
    const result = await startPrerendered({ preload: async () => {}, hydrate: () => hydrated++, recover: () => true });
    expect(result).toBe("hydrated");
    expect(hydrated).toBe(1);
  });

  test("reloads instead of hydrating when the body chunk is gone", async () => {
    let hydrated = 0;
    const result = await startPrerendered({
      preload: () => Promise.reject(new Error("404")),
      hydrate: () => hydrated++,
      recover: () => true,
    });
    expect(result).toBe("reloading");
    expect(hydrated).toBe(0);
  });

  test("leaves the prerendered HTML readable when it cannot reload again", async () => {
    let hydrated = 0;
    const result = await startPrerendered({
      preload: () => Promise.reject(new Error("404")),
      hydrate: () => hydrated++,
      recover: () => false,
    });
    expect(result).toBe("static");
    expect(hydrated).toBe(0);
  });
});
