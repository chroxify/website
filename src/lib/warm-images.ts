import { whenIdle } from "@/lib/idle";
import { warmList } from "@/lib/warm-list";

/* Pictures every reader sees on another page: project marks and my photo.
   Vite turns each into its hashed URL at build time. */
const ALWAYS = Object.values(
  import.meta.glob<string>(["../assets/marks/*.{png,svg}", "../assets/me/*.webp"], {
    eager: true,
    import: "default",
    query: "?url",
  }),
);

/* Pictures shown only on hover: project and craft stills and link
   previews. A phone can't hover, so it never fetches them. */
const ON_HOVER = Object.values(
  import.meta.glob<string>(
    ["../assets/projects/*.{webp,png}", "../assets/crafts/*.webp", "../assets/previews/*.webp"],
    { eager: true, import: "default", query: "?url" },
  ),
);

/* The decoded images, held for the whole visit so the browser keeps them
   in its memory cache and an <img> of any of them paints in its first
   frame: no blank square, no pop-in on hover or after a page change. */
const kept: HTMLImageElement[] = [];

/* Fetches and decodes them once the first page is idle, a few at a
   time so they never compete with what is on screen. Returns how many it
   started. Skipped where the reader asked to save data. */
export function warmImages(urls?: readonly string[], batch = 4): number {
  if (typeof Image === "undefined" || kept.length > 0) return 0;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return 0;
  urls ??= warmList(matchMedia("(hover: hover) and (pointer: fine)").matches, ALWAYS, ON_HOVER);
  const queue = [...urls];
  const next = () => {
    const chunk = queue.splice(0, batch);
    if (chunk.length === 0) return;
    void Promise.allSettled(
      chunk.map((src) => {
        const image = new Image();
        image.decoding = "async";
        image.src = src;
        kept.push(image);
        return image.decode();
      }),
    ).then(next);
  };
  whenIdle(next, { timeout: 2500 });
  return urls.length;
}
