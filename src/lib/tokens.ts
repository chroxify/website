/* The design tokens as data, for the demos that show them. Each entry names a CSS
   custom property defined in src/styles/tokens.css; tokens.test.ts fails
   when one is listed here but missing there, or the other way round for
   the colour, radius and type groups. */

export type Token = { name: string; note?: string };
export type TokenGroup = { title: string; note: string; tokens: Token[] };

export const colorGroups: TokenGroup[] = [
  {
    title: "Surfaces",
    note: "bg-1 is the base, bg-4 the most recessed. The page sits under bg-1 in dark.",
    tokens: [
      { name: "--background", note: "Page" },
      { name: "--bg-1", note: "Base" },
      { name: "--bg-2", note: "Muted fill" },
      { name: "--bg-3", note: "Hover fill, hairline" },
      { name: "--bg-4", note: "Pressed fill, strong hairline" },
    ],
  },
  {
    title: "Foregrounds",
    note: "fg-2 and up carry text; fg-1 is decoration only.",
    tokens: [
      { name: "--fg-1", note: "Rules, disabled" },
      { name: "--fg-2", note: "Meta, captions" },
      { name: "--fg-3", note: "Body copy" },
      { name: "--fg-4", note: "Headings, emphasis" },
    ],
  },
  {
    title: "Surface washes",
    note: "The surface steps as alpha, for layering on shaders and images.",
    tokens: [{ name: "--bg-a1" }, { name: "--bg-a2" }, { name: "--bg-a3" }, { name: "--bg-a4" }],
  },
  {
    title: "Ink washes",
    note: "The foreground steps as alpha.",
    tokens: [{ name: "--fg-a1" }, { name: "--fg-a2" }, { name: "--fg-a3" }, { name: "--fg-a4" }],
  },
  {
    title: "Accent",
    note: "The one colour. primary-4 is a fill; primary-text reads as text.",
    tokens: [
      { name: "--primary-1", note: "Tint" },
      { name: "--primary-2", note: "Soft" },
      { name: "--primary-3", note: "Focus ring" },
      { name: "--primary-4", note: "Fill" },
      { name: "--primary-5", note: "Fill on hover" },
      { name: "--primary-text", note: "Links" },
    ],
  },
  {
    title: "Accent washes",
    note: "The accent as alpha: selection, highlights, tinted rows.",
    tokens: [
      { name: "--primary-a1" },
      { name: "--primary-a2" },
      { name: "--primary-a3" },
      { name: "--primary-a4" },
    ],
  },
  {
    title: "Hover",
    note: "One fill and one edge for anything under the pointer.",
    tokens: [
      { name: "--hover-fill", note: "Secondary button, linked card" },
      { name: "--hover-edge", note: "Appears on hover only" },
    ],
  },
  {
    title: "Shader",
    note: "The gradient's palette, lifted in dark so it glows.",
    tokens: [
      { name: "--shader-base", note: "Base" },
      { name: "--shader-fold", note: "Fold" },
      { name: "--shader-glow", note: "Glow" },
    ],
  },
];

/* Font sizes from largest to smallest, with their Tailwind utility and
   size / line height in px (checked against tokens.css by the test). */
export const typeScale: { name: string; utility: string; use: string; metrics: string }[] = [
  { name: "--text-3xl", utility: "text-3xl", metrics: "40 / 44", use: "Display" },
  { name: "--text-2xl", utility: "text-2xl", metrics: "28 / 32", use: "Page title" },
  { name: "--text-xl", utility: "text-xl", metrics: "22 / 28", use: "Section title" },
  { name: "--text-lg", utility: "text-lg", metrics: "18 / 26", use: "Lead" },
  { name: "--text-base", utility: "text-base", metrics: "15 / 24", use: "Body, reading" },
  { name: "--text-sm", utility: "text-sm", metrics: "14 / 20", use: "Controls, lists" },
  { name: "--text-xs", utility: "text-xs", metrics: "13 / 18", use: "Captions" },
  { name: "--text-2xs", utility: "text-2xs", metrics: "12 / 16", use: "Meta, counts" },
];

export const radii: Token[] = [
  { name: "--radius-pill", note: "Every control" },
  { name: "--radius-surface", note: "Cards, frames, figures" },
  { name: "--radius-nested", note: "Inside a surface, inset by --surface-inset" },
  { name: "--radius-inline", note: "Code and keys inside text" },
];

export const shadows: Token[] = [
  { name: "--hairline-shadow", note: "A surface on the page" },
  { name: "--raised-shadow", note: "A surface that floats; lift shows in light only" },
  { name: "--control-shadow", note: "A solid control" },
  { name: "--hover-shadow", note: "A quiet control or linked card under the pointer" },
];

export const layout: Token[] = [
  { name: "--measure", note: "The column for reading" },
  { name: "--gutter", note: "Least space beside the column" },
  { name: "--header-height", note: "The header row" },
  { name: "--header-inset-top", note: "Extra room above the header's line" },
  { name: "--space-page", note: "Header to page" },
  { name: "--space-section", note: "Between sections" },
  { name: "--space-footer", note: "Page to footer" },
  { name: "--footer-inset-bottom", note: "Room under the footer's line" },
];

export const easings: Token[] = [
  { name: "--ease-out", note: "Default for every transition" },
  { name: "--ease-in-out", note: "Something that travels and settles" },
  { name: "--ease-drawer", note: "Slides like a drawer" },
  { name: "--ease-emphasized", note: "Indicators, chevrons" },
  { name: "--ease-surface", note: "A card's fill and what moves with it" },
];

export const durations: Token[] = [
  { name: "--duration-state", note: "Hover, press, focus" },
  { name: "--duration-popup", note: "Popovers, tooltips" },
  { name: "--duration-move", note: "Indicators, heights" },
  { name: "--duration-sheet", note: "Sheets" },
];

export const allTokens = (): string[] => [
  ...colorGroups.flatMap((group) => group.tokens.map((token) => token.name)),
  ...typeScale.map((size) => size.name),
  ...[radii, shadows, layout, easings, durations].flat().map((token) => token.name),
];
