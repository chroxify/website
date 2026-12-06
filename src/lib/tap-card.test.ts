import { beforeEach, describe, expect, test } from "bun:test";
import { attachTapCard, CARD_OPEN_EVENT, DISMISS_CLICK_MS, SCROLL_CLOSE, type TapCardEnv, type TapCardRoot } from "./tap-card";


/* A stand-in for the page: plain EventTargets with just what the card reads. */
function setup({ touch = true, cardLeft = 40, column = { left: 16, right: 374, width: 358 } } = {}) {
  const props = new Map<string, string>();
  const link = Object.assign(new EventTarget(), { closest: (s: string) => (s === "a" ? link : null) });
  const still = Object.assign(new EventTarget(), { closest: (s: string) => (s === "a" ? still : null) });
  const plain = Object.assign(new EventTarget(), { closest: () => null });
  const card = {
    contains: (node: unknown) => node === still,
    getBoundingClientRect: () => ({ left: cardLeft, right: cardLeft + 288, width: 288 }),
  };
  const root: TapCardRoot = Object.assign(new EventTarget(), {
    dataset: {} as Record<string, string | undefined>,
    style: {
      setProperty: (name: string, value: string) => props.set(name, value),
      removeProperty: (name: string) => props.delete(name),
    },
    contains: (node: unknown): boolean => node === root || node === link || node === still || node === plain,
    querySelector: () => card,
    closest: () => ({ getBoundingClientRect: () => column }),
  });
  const win = Object.assign(new EventTarget(), { scrollY: 0 });
  const doc = new EventTarget();
  const blurred: string[] = [];
  let focus: { blur(): void } | null = null;
  const env: TapCardEnv = { touch: () => touch, win, doc, bodyBox: () => column, focused: () => focus };
  const changes: boolean[] = [];
  const stop = attachTapCard(root, env, (open) => changes.push(open));
  const focusOn = (node: EventTarget, name: string) => {
    focus = Object.assign(node, { blur: () => blurred.push(name) });
  };
  return { root, link, still, plain, win, doc, props, changes, stop, focusOn, blurred };
}

/* A click dispatched on `target`, bubbling to the root as the browser would. */
function tap(target: EventTarget, root: EventTarget) {
  const event = new Event("click", { cancelable: true });
  Object.defineProperty(event, "target", { value: target });
  root.dispatchEvent(event);
  return event;
}
function fire(on: EventTarget, type: string, target?: unknown, extra: Record<string, unknown> = {}) {
  const event = new Event(type);
  if (target !== undefined) Object.defineProperty(event, "target", { value: target });
  for (const [key, value] of Object.entries(extra)) Object.defineProperty(event, key, { value });
  on.dispatchEvent(event);
}

describe("attachTapCard", () => {
  let page: ReturnType<typeof setup>;
  beforeEach(() => {
    page = setup();
  });

  test("the first tap on the link opens the card instead of following it", () => {
    const event = tap(page.link, page.root);
    expect(event.defaultPrevented).toBe(true);
    expect(page.root.dataset.open).toBe("");
    expect(page.changes).toEqual([true]);
  });

  test("a second tap on the link follows it", () => {
    tap(page.link, page.root);
    const event = tap(page.link, page.root);
    expect(event.defaultPrevented).toBe(false);
    expect(page.root.dataset.open).toBe("");
  });

  test("a second tap on a trigger that is not a link closes the card", () => {
    tap(page.plain, page.root);
    tap(page.plain, page.root);
    expect(page.root.dataset.open).toBeUndefined();
    expect(page.changes).toEqual([true, false]);
  });

  test("the still inside the card goes through untouched", () => {
    const event = tap(page.still, page.root);
    expect(event.defaultPrevented).toBe(false);
    expect(page.root.dataset.open).toBeUndefined();
  });

  test("a press outside closes it; a press inside does not", () => {
    tap(page.link, page.root);
    fire(page.doc, "pointerdown", page.still);
    expect(page.root.dataset.open).toBe("");
    fire(page.doc, "pointerdown", new EventTarget());
    expect(page.root.dataset.open).toBeUndefined();
  });

  test("it closes once the page scrolls past a few pixels, not before", () => {
    tap(page.link, page.root);
    page.win.scrollY = SCROLL_CLOSE;
    fire(page.win, "scroll");
    expect(page.root.dataset.open).toBe("");
    page.win.scrollY = SCROLL_CLOSE + 1;
    fire(page.win, "scroll");
    expect(page.root.dataset.open).toBeUndefined();
  });

  test("closing lets go of a focus inside the card, so CSS cannot hold it open", () => {
    page.focusOn(page.plain, "trigger");
    tap(page.plain, page.root);
    page.win.scrollY = SCROLL_CLOSE + 1;
    fire(page.win, "scroll");
    expect(page.blurred).toEqual(["trigger"]);
  });

  test("a focus elsewhere on the page is left alone", () => {
    tap(page.plain, page.root);
    page.focusOn(new EventTarget(), "elsewhere");
    fire(page.doc, "keydown", undefined, { key: "Escape" });
    expect(page.root.dataset.open).toBeUndefined();
    expect(page.blurred).toEqual([]);
  });

  test("a tap outside on a link closes the card and does not follow the link", () => {
    tap(page.plain, page.root);
    const row = Object.assign(new EventTarget(), { closest: (s: string) => (s.startsWith("a") ? row : null) });
    fire(page.doc, "pointerdown", row, { timeStamp: 1000 });
    expect(page.root.dataset.open).toBeUndefined();
    const click = new Event("click", { cancelable: true });
    Object.defineProperty(click, "timeStamp", { value: 1100 });
    page.doc.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    // Only that one click: the next tap on the link goes through.
    const next = new Event("click", { cancelable: true });
    page.doc.dispatchEvent(next);
    expect(next.defaultPrevented).toBe(false);
  });

  test("a press that turned into a scroll leaves a later click alone", () => {
    tap(page.plain, page.root);
    const row = Object.assign(new EventTarget(), { closest: (s: string) => (s.startsWith("a") ? row : null) });
    fire(page.doc, "pointerdown", row, { timeStamp: 1000 });
    const late = new Event("click", { cancelable: true });
    Object.defineProperty(late, "timeStamp", { value: 1001 + DISMISS_CLICK_MS });
    page.doc.dispatchEvent(late);
    expect(late.defaultPrevented).toBe(false);
  });

  test("a tap on another card's word is not swallowed, so it opens that card", () => {
    tap(page.plain, page.root);
    const other = Object.assign(new EventTarget(), { closest: () => other });
    fire(page.doc, "pointerdown", other, { timeStamp: 1000 });
    const click = new Event("click", { cancelable: true });
    Object.defineProperty(click, "timeStamp", { value: 1050 });
    page.doc.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  test("Escape and a resize close it", () => {
    tap(page.link, page.root);
    fire(page.doc, "keydown", undefined, { key: "Escape" });
    expect(page.root.dataset.open).toBeUndefined();
    tap(page.link, page.root);
    fire(page.win, "resize");
    expect(page.root.dataset.open).toBeUndefined();
  });

  test("another card opening closes this one", () => {
    tap(page.link, page.root);
    page.win.dispatchEvent(new CustomEvent(CARD_OPEN_EVENT, { detail: {} }));
    expect(page.root.dataset.open).toBeUndefined();
  });

  test("a card that would run past the column slides back inside it", () => {
    const wide = setup({ cardLeft: 200 });
    tap(wide.link, wide.root);
    expect(wide.props.get("--preview-shift")).toBe(`${-(200 + 288 - 374)}px`);
    tap(wide.plain, wide.root);
    fire(wide.doc, "pointerdown", new EventTarget());
    expect(wide.props.has("--preview-shift")).toBe(false);
  });

  test("a card inside the column is not shifted", () => {
    tap(page.link, page.root);
    expect(page.props.has("--preview-shift")).toBe(false);
  });

  test("with a pointer that hovers, taps do nothing: CSS opens it on hover", () => {
    const desk = setup({ touch: false });
    const event = tap(desk.link, desk.root);
    expect(event.defaultPrevented).toBe(false);
    expect(desk.root.dataset.open).toBeUndefined();
  });

  test("cleanup closes the card and stops listening", () => {
    tap(page.link, page.root);
    page.stop();
    expect(page.root.dataset.open).toBeUndefined();
    tap(page.link, page.root);
    expect(page.root.dataset.open).toBeUndefined();
  });
});

