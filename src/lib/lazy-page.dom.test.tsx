/* lazyPage in a real client render: the effect that waits for a chunk
   only runs in a browser, so these tests mount the page into happy-dom's
   document (registered for this file alone) and drive it with act(). */
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { ComponentType } from "react";

beforeAll(() => {
  GlobalRegistrator.register();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterAll(() => GlobalRegistrator.unregister());

/* Imported after the DOM exists: react-dom reads it when it loads. */
const load = async () => {
  const [{ act }, { createRoot }, { lazyPage }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("./lazy-page"),
  ]);
  return { act, createRoot, lazyPage };
};

function Hello({ name }: { name: string }) {
  return <p>Hello {name}</p>;
}

/* A chunk the test hands over (or fails) when it chooses. */
function lateChunk() {
  let arrive!: (page: ComponentType<{ name: string }>) => void;
  let fail!: (error: Error) => void;
  const chunk = new Promise<ComponentType<{ name: string }>>((resolve, reject) => {
    arrive = resolve;
    fail = reject;
  });
  return { load: () => chunk, arrive, fail };
}

let unmount: (() => void) | undefined;
afterEach(() => {
  unmount?.();
  unmount = undefined;
  document.body.innerHTML = "";
});

async function mount(Page: ComponentType<{ name: string }>) {
  const { act, createRoot } = await load();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<Page name="you" />));
  unmount = () => void act(() => root.unmount());
  return { container, act };
}

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

describe("lazyPage in the browser", () => {
  test("a page whose chunk arrives late draws nothing, then the page once it is in", async () => {
    const { lazyPage } = await load();
    const chunk = lateChunk();
    const Page = lazyPage(chunk.load, () => false);
    const { container, act } = await mount(Page);
    expect(container.innerHTML).toBe("");

    await act(async () => {
      chunk.arrive(Hello);
      await tick();
    });
    expect(container.textContent).toBe("Hello you");
  });

  test("a chunk that fails with no reload left shows the Reload message, never a blank page", async () => {
    const { lazyPage } = await load();
    const chunk = lateChunk();
    const Page = lazyPage(chunk.load, () => false);
    const { container, act } = await mount(Page);

    await act(async () => {
      chunk.fail(new Error("chunk gone"));
      await tick();
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("didn't load");
  });

  test("a reload that never happens still ends on the Reload message after the grace time", async () => {
    const { lazyPage } = await load();
    const chunk = lateChunk();
    const Page = lazyPage(chunk.load, () => true, 20);
    const { container, act } = await mount(Page);

    await act(async () => {
      chunk.fail(new Error("chunk gone"));
      await tick();
    });
    expect(container.innerHTML).toBe("");

    await act(async () => {
      await tick(40);
    });
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
  });

  test("a page left before its chunk arrives does not update after it is gone", async () => {
    const { lazyPage } = await load();
    const chunk = lateChunk();
    const Page = lazyPage(chunk.load, () => false);
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => errors.push(args);
    try {
      const { act } = await mount(Page);
      unmount?.();
      unmount = undefined;
      await act(async () => {
        chunk.arrive(Hello);
        await tick();
      });
    } finally {
      console.error = original;
    }
    expect(errors).toEqual([]);
  });
});
