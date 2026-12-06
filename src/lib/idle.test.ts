import { describe, expect, test } from "bun:test";
import { type IdleScope, type LoadScope, whenIdle, whenLoadedAndIdle } from "./idle";

function fakeScope(withIdle: boolean) {
  const idle: Array<{ run: () => void; timeout?: number }> = [];
  const timers: Array<{ run: () => void; ms: number }> = [];
  const cancelled: number[] = [];
  const scope: IdleScope = {
    setTimeout: (run, ms) => timers.push({ run, ms }) - 1,
    clearTimeout: (handle) => cancelled.push(handle),
  };
  if (withIdle) {
    scope.requestIdleCallback = (run, options) => idle.push({ run, timeout: options?.timeout }) - 1;
    scope.cancelIdleCallback = (handle) => cancelled.push(handle);
  }
  return { scope, idle, timers, cancelled };
}

describe("whenIdle", () => {
  test("waits for an idle period, with a deadline", () => {
    const { scope, idle, timers } = fakeScope(true);
    let ran = 0;
    whenIdle(() => ran++, { timeout: 900 }, scope);
    expect(ran).toBe(0);
    expect(timers).toHaveLength(0);
    expect(idle[0]?.timeout).toBe(900);
    idle[0]?.run();
    expect(ran).toBe(1);
  });

  test("falls back to a short timer without requestIdleCallback", () => {
    const { scope, timers } = fakeScope(false);
    let ran = 0;
    whenIdle(() => ran++, { fallbackDelay: 120 }, scope);
    expect(timers[0]?.ms).toBe(120);
    timers[0]?.run();
    expect(ran).toBe(1);
  });

  test("cancelling stops it, even if the callback still fires", () => {
    for (const withIdle of [true, false]) {
      const { scope, idle, timers, cancelled } = fakeScope(withIdle);
      let ran = 0;
      const cancel = whenIdle(() => ran++, {}, scope);
      cancel();
      expect(cancelled).toEqual([0]);
      (withIdle ? idle[0] : timers[0])?.run();
      expect(ran).toBe(0);
    }
  });

  test("runs at most once", () => {
    const { scope, idle } = fakeScope(true);
    let ran = 0;
    whenIdle(() => ran++, {}, scope);
    idle[0]?.run();
    idle[0]?.run();
    expect(ran).toBe(1);
  });
});

describe("whenLoadedAndIdle", () => {
  function loadScope(readyState: string) {
    const base = fakeScope(true);
    const listeners: Array<() => void> = [];
    const removed: Array<() => void> = [];
    const scope: LoadScope = {
      ...base.scope,
      document: { readyState },
      addEventListener: (_type, run) => listeners.push(run),
      removeEventListener: (_type, run) => removed.push(run),
    };
    return { ...base, scope, listeners, removed };
  }

  test("waits for the load event, then for an idle period", () => {
    const { scope, idle, listeners } = loadScope("interactive");
    let ran = 0;
    whenLoadedAndIdle(() => ran++, { timeout: 4000 }, scope);
    expect(idle).toHaveLength(0);
    listeners[0]?.();
    expect(ran).toBe(0);
    expect(idle[0]?.timeout).toBe(4000);
    idle[0]?.run();
    expect(ran).toBe(1);
  });

  test("goes straight to the idle wait when the page has loaded", () => {
    const { scope, idle, listeners } = loadScope("complete");
    let ran = 0;
    whenLoadedAndIdle(() => ran++, {}, scope);
    expect(listeners).toHaveLength(0);
    idle[0]?.run();
    expect(ran).toBe(1);
  });

  test("cancelling before load drops the listener and never runs", () => {
    const { scope, idle, listeners, removed } = loadScope("loading");
    let ran = 0;
    const cancel = whenLoadedAndIdle(() => ran++, {}, scope);
    cancel();
    expect(removed).toEqual([listeners[0] as () => void]);
    expect(idle).toHaveLength(0);
    expect(ran).toBe(0);
  });

  test("cancelling after load cancels the idle wait", () => {
    const { scope, idle, cancelled } = loadScope("complete");
    let ran = 0;
    const cancel = whenLoadedAndIdle(() => ran++, {}, scope);
    cancel();
    expect(cancelled).toEqual([0]);
    idle[0]?.run();
    expect(ran).toBe(0);
  });
});
