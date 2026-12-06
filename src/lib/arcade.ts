/* The arcade cabinet's geometry (eggs.tsx, Arcade). The page sits on the
   cabinet's screen as itself, shrunk by `scale`, so the screen has the
   viewport's own proportions and the page lays out exactly as it did. */

export const MARQUEE = 76;
export const BEZEL = 22;
export const DECK = 84;

export type ArcadeLayout = {
  /* How far the page is shrunk onto the screen. */
  scale: number;
  /* The screen, in viewport pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
};

export function arcadeLayout(viewportWidth: number, viewportHeight: number): ArcadeLayout {
  const room = { x: 220, y: MARQUEE + 2 * BEZEL + DECK + 48 };
  const scale = Math.max(
    0.3,
    Math.min(0.62, (viewportWidth - room.x) / viewportWidth, (viewportHeight - room.y) / viewportHeight),
  );
  const width = viewportWidth * scale;
  const height = viewportHeight * scale;
  const stack = MARQUEE + 2 * BEZEL + height + DECK;
  return {
    scale,
    x: (viewportWidth - width) / 2,
    y: Math.max(0, (viewportHeight - stack) / 2) + MARQUEE + BEZEL,
    width,
    height,
  };
}

/* The camera's first frame: the cabinet scaled up around its screen so
   far that the screen fills the viewport exactly, where the page was. It
   pulls back from there to rest. */
export function fullScreen(layout: ArcadeLayout): string {
  const zoom = 1 / layout.scale;
  return `translate(${-layout.x * zoom}px, ${-layout.y * zoom}px) scale(${zoom})`;
}
