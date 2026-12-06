import { describe, expect, test } from "bun:test";
import { within } from "./avatar-ready";

describe("within", () => {
  test("settles when the promise does, if that comes first", async () => {
    let done = false;
    await within(Promise.resolve().then(() => void (done = true)), 1000);
    expect(done).toBe(true);
  });

  test("gives up after the cap, so a slow image never holds a page", async () => {
    const start = performance.now();
    await within(new Promise<void>(() => {}), 20);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
