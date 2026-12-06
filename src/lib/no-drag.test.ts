import { describe, expect, test } from "bun:test";
import { isDraggable, preventLinkDrag } from "./no-drag";

const el = (matches: boolean) => ({ closest: () => (matches ? {} : null) });

describe("isDraggable", () => {
  test("a link or an image, or anything inside one, is held still", () => {
    expect(isDraggable(el(true) as unknown as EventTarget)).toBe(true);
  });
  test("plain text and nothing at all stay draggable", () => {
    expect(isDraggable(el(false) as unknown as EventTarget)).toBe(false);
    expect(isDraggable(null)).toBe(false);
    expect(isDraggable({} as EventTarget)).toBe(false);
  });
});

describe("preventLinkDrag", () => {
  test("cancels a drag that starts on a link and lets one on text go", () => {
    let handler: ((event: Event) => void) | undefined;
    preventLinkDrag({ addEventListener: (_: string, fn: unknown) => (handler = fn as (event: Event) => void) } as never);
    let cancelled = 0;
    const event = (matches: boolean) => ({ target: el(matches), preventDefault: () => cancelled++ }) as unknown as Event;
    handler?.(event(true));
    handler?.(event(false));
    expect(cancelled).toBe(1);
  });
});
