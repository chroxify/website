/* The home page's identity (my photo and name) is one element: it sits at
   the top of the page at full size and, as the page scrolls, shrinks into
   the header and stays there. Nothing is swapped: the same photo and the
   same name travel, driven by scroll, so the motion is exactly as fast as
   the reader's hand. These are the numbers that drive it.

   `progress` is 0 at rest and 1 once the element has docked: the share of
   the distance from where it starts to where it sticks. */
export function dockProgress(scrollY: number, distance: number): number {
  if (!(distance > 0)) return scrollY > 0 ? 1 : 0;
  return Math.min(1, Math.max(0, scrollY / distance));
}

/* The photo's size at rest (exactly the name and the line under it,
   20px + 18px with no gap) and docked, the gap after it in both, and the
   name's two type sizes (text-base, text-sm). */
export const DOCK = {
  avatarRest: 38,
  avatarDocked: 22,
  gapRest: 12,
  gapDocked: 8,
  nameRest: 15,
  nameDocked: 14,
} as const;

/* How far the words move left as the photo in front of them shrinks and
   the gap closes: at rest 0, docked the full difference. */
export function textShift(progress: number): number {
  return -progress * (DOCK.avatarRest - DOCK.avatarDocked + DOCK.gapRest - DOCK.gapDocked);
}

export function avatarScale(progress: number): number {
  return 1 - progress * (1 - DOCK.avatarDocked / DOCK.avatarRest);
}

export function nameScale(progress: number): number {
  return 1 - progress * (1 - DOCK.nameDocked / DOCK.nameRest);
}

/* What leaves as it docks (the line under the name) is gone by 40% of
   the way, so the header never holds half a sentence. The contact links
   stay: they dock with the photo and name, at the header's right. */
export function fadeOut(progress: number): number {
  return Math.max(0, 1 - progress / 0.4);
}

/* The header shows its own small photo and name everywhere but home,
   where the identity docks into it instead. */
export function headerShowsName(location: string): boolean {
  return location !== "/";
}

/* Raised (use-transition-location.ts) right after a navigation has put
   the new page at its scroll position, still inside the transition: the
   home photo paints its dock from that position at once, so the picture
   the photo glides to is where it will stay, not where the last page was
   scrolled to. */
export const SCROLL_ARRIVED = "page:scroll-arrived";
