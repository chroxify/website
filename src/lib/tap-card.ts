import { type RefObject, useEffect } from "react";
import { columnShift, TOUCH_QUERY, tapOnCardLink } from "./touch";

/* Tells every other open card to close: only one is open at a time. */
export const CARD_OPEN_EVENT = "tap-card:open";

/* How far the page may scroll under an open card before it closes. */
export const SCROLL_CLOSE = 12;
/* A tap that closes a card is spent on closing it: a click it makes on a
   link or button underneath within this long is swallowed. */
export const DISMISS_CLICK_MS = 600;

type Box = { left: number; right: number; width: number };
type Node = { closest?: (selector: string) => unknown };
/* The few things the card reads off the page, so a test can stand them in. */
export type TapCardRoot = EventTarget & {
  dataset: Record<string, string | undefined>;
  style: { setProperty(name: string, value: string): void; removeProperty(name: string): unknown };
  contains(node: unknown): boolean;
  querySelector(selector: string): { contains(node: unknown): boolean; firstElementChild?: unknown; getBoundingClientRect(): Box } | null;
  closest(selector: string): { getBoundingClientRect(): Box } | null;
};
export type TapCardEnv = {
  touch: () => boolean;
  win: EventTarget & { scrollY: number };
  doc: EventTarget;
  bodyBox: () => Box;
  /* What has focus now, so a close can let go of it (below). */
  focused?: () => { blur(): void } | null;
};

/* Opens a hover card on a tap, on a touch screen only. `root` is the
   `.preview` wrapper: it gets `data-open`, and global.css opens its
   `.preview-card` the way a hover does on desktop. The first tap on a
   link opens the card instead of following it, and a second tap follows
   it; a wrapper that is not a link (a place, a clock) closes on the
   second tap instead. A tap anywhere else, a scroll, a resize or Escape
   closes it, and so does another card opening. While open, the card
   slides sideways to stay inside the column it opens in
   (`--preview-shift`). Desktop is never touched: its cards open on hover
   in CSS. Returns the cleanup. */
export function attachTapCard(root: TapCardRoot, env: TapCardEnv, onOpen?: (open: boolean) => void): () => void {
  const { win, doc } = env;
  let open = false;
  let scrollAt = 0;

  const card = () => root.querySelector(".preview-card");
  const place = () => {
    const el = card();
    if (!el) return;
    root.style.removeProperty("--preview-shift");
    const inner = el.firstElementChild as { getBoundingClientRect?: () => Box } | undefined;
    const box = inner?.getBoundingClientRect ? inner.getBoundingClientRect() : el.getBoundingClientRect();
    const column = root.closest("p, li, footer")?.getBoundingClientRect() ?? env.bodyBox();
    const shift = columnShift(box.left, box.width, column);
    if (shift) root.style.setProperty("--preview-shift", `${shift}px`);
  };

  /* A tap outside closes the card and does nothing else: a row or a link
     under the finger is not opened by the tap that was meant to dismiss.
     Another card's word is the exception, so one tap moves between cards. */
  let swallowUntil = 0;
  const onDismissClick = (event: Event) => {
    doc.removeEventListener("click", onDismissClick, true);
    if (event.timeStamp > swallowUntil) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const onOutside = (event: Event) => {
    if (root.contains(event.target)) return;
    setOpen(false);
    const target = event.target as { closest?: (selector: string) => unknown } | null;
    if (!target?.closest?.("a, button, [role='button']") || target.closest(".preview")) return;
    swallowUntil = event.timeStamp + DISMISS_CLICK_MS;
    doc.addEventListener("click", onDismissClick, true);
  };
  const onScroll = () => {
    if (Math.abs(win.scrollY - scrollAt) > SCROLL_CLOSE) setOpen(false);
  };
  const onKey = (event: Event) => {
    if ((event as KeyboardEvent).key === "Escape") setOpen(false);
  };
  const onOther = (event: Event) => {
    if ((event as CustomEvent<unknown>).detail !== root) setOpen(false);
  };
  const close = () => setOpen(false);

  function setOpen(next: boolean) {
    if (next === open) return;
    open = next;
    if (next) {
      root.dataset.open = "";
      place();
      scrollAt = win.scrollY;
      win.dispatchEvent(new CustomEvent(CARD_OPEN_EVENT, { detail: root }));
      doc.addEventListener("pointerdown", onOutside, true);
      win.addEventListener("scroll", onScroll, { passive: true });
      win.addEventListener("resize", close);
      doc.addEventListener("keydown", onKey);
    } else {
      delete root.dataset.open;
      root.style.removeProperty("--preview-shift");
      /* A tap focuses what it lands on, and `.preview:focus-within` keeps
         a card open for the keyboard: let go of the focus, or a card shut
         by a scroll would stay on screen. */
      const focus = env.focused?.();
      if (focus && root.contains(focus)) focus.blur();
      doc.removeEventListener("pointerdown", onOutside, true);
      win.removeEventListener("scroll", onScroll);
      win.removeEventListener("resize", close);
      doc.removeEventListener("keydown", onKey);
    }
    onOpen?.(next);
  }

  const onClick = (event: Event) => {
    if (!env.touch()) return;
    const target = event.target as Node | null;
    // The card's own link (the still) goes where it says.
    if (target && card()?.contains(target)) return;
    const link = target?.closest?.("a");
    if (tapOnCardLink(open) === "open") {
      event.preventDefault();
      setOpen(true);
    } else if (!link || !root.contains(link)) {
      setOpen(false);
    }
  };

  root.addEventListener("click", onClick);
  win.addEventListener(CARD_OPEN_EVENT, onOther);
  return () => {
    setOpen(false);
    root.removeEventListener("click", onClick);
    win.removeEventListener(CARD_OPEN_EVENT, onOther);
    doc.removeEventListener("click", onDismissClick, true);
  };
}

/* attachTapCard on a ref, against the real page. */
export function useTapCard(ref: RefObject<HTMLElement | null>, onOpen?: (open: boolean) => void): void {
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof matchMedia !== "function") return;
    const media = matchMedia(TOUCH_QUERY);
    return attachTapCard(
      root,
      {
        touch: () => media.matches,
        win: window,
        doc: document,
        bodyBox: () => document.body.getBoundingClientRect(),
        focused: () => (document.activeElement instanceof HTMLElement ? document.activeElement : null),
      },
      onOpen,
    );
  }, [ref, onOpen]);
}
