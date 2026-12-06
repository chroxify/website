import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/lib/cx";
import { mergeLines, noteArrow, noteOffset } from "./logic";

/* An aside to the text: a detail, a source, a caveat. On a wide screen it
   hangs in the right margin with a hand-drawn arrow that ends on exactly
   what it explains; on a narrow one it sits in the text as a quiet inset,
   with no arrow.

   What it points at, in order:
   - `target`: a CSS selector inside the article, such as a pill in a demo;
   - `anchor`: words in the paragraph right after the note;
   - otherwise the end of that paragraph's first line.
   The note moves up or down to sit level with its target, and the arrow
   is measured again whenever the page reflows or the demo changes, so it
   never points into empty space. With nothing to point at (the demo state
   has no such element) it draws no arrow.

   Put it just before the paragraph it belongs to. A title is optional. */
export function SideNote({
  title,
  anchor,
  target,
  className,
  children,
}: {
  title?: string;
  anchor?: string;
  target?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [arrow, setArrowState] = useState<{ line: string; head: string } | null>(null);
  /* Only a changed arrow re-renders, so measuring often stays cheap. */
  const setArrow = (next: { line: string; head: string } | null) =>
    setArrowState((current) => (current?.line === next?.line && current?.head === next?.head ? current : next));
  const [shift, setShift] = useState(0);
  const shiftRef = useRef(0);
  /* The anchor's words, marked while the reader hovers the note with the
     same highlighter stroke as selecting my name (.scribble-stroke). */
  const words = useRef<Range | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const clearTimer = useRef(0);
  const mark = () => {
    window.clearTimeout(clearTimer.current);
    setMarks(words.current ? lineMarks(words.current) : []);
  };
  const unmark = () => {
    setMarks((current) => current.map((m) => ({ ...m, leaving: true })));
    window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => setMarks([]), 360);
  };
  /* The strokes sit fixed on screen, so a scroll takes them away. */
  useEffect(() => {
    if (marks.length === 0) return;
    const onScroll = () => setMarks([]);
    window.addEventListener("scroll", onScroll, { passive: true, once: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [marks.length]);
  useEffect(() => () => window.clearTimeout(clearTimer.current), []);

  useEffect(() => {
    const note = ref.current;
    if (!note) return;
    const article = note.closest("article") ?? document.body;
    let frame = 0;

    const measure = () => {
      frame = 0;
      if (getComputedStyle(note).float !== "right") {
        if (shiftRef.current !== 0) setShift((shiftRef.current = 0));
        setArrow(null);
        return;
      }
      const point = targetPoint(note, article, anchor, target);
      words.current = point?.words ?? null;
      if (!point) {
        setArrow(null);
        return;
      }
      const box = note.getBoundingClientRect();
      /* Where the note would sit without the shift already applied. */
      const top = box.top - shiftRef.current;
      const firstLine = Number.parseFloat(getComputedStyle(note).lineHeight) || 20;
      /* Over a demo element the note sits a little higher, so the arrow
         comes down onto it rather than across. */
      const next = noteOffset(top, point.arrive === "down" ? point.y - 28 : point.y, firstLine);
      if (next !== shiftRef.current) setShift((shiftRef.current = next));
      const from = { x: -8, y: firstLine / 2 };
      setArrow(noteArrow(from, { x: point.x - box.left, y: point.y - top - next }, point.arrive));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    schedule();
    void document.fonts?.ready.then(schedule);
    const resize = new ResizeObserver(schedule);
    resize.observe(article);
    /* A demo changing state (a pill turned on) can move or remove the target. */
    const mutations = new MutationObserver(schedule);
    mutations.observe(article, { subtree: true, childList: true, attributes: Boolean(target) });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [anchor, target]);

  return (
    <aside
      ref={ref}
      onPointerEnter={mark}
      onPointerLeave={unmark}
      className={cx("side-note not-prose", className)}
      style={shift ? { translate: `0 ${shift}px` } : undefined}
    >
      {arrow ? (
        <svg className="side-note-arrow" aria-hidden>
          <path d={arrow.line} />
          <path d={arrow.head} />
        </svg>
      ) : null}
      {title ? <p className="mb-1 text-2xs font-medium text-fg-3">{title}</p> : null}
      <div className="flex flex-col gap-2 text-xs text-fg-2 text-pretty">{children}</div>
      {marks.length > 0
        ? createPortal(
            <span aria-hidden className="scribble">
              {marks.map((m) => (
                <span
                  key={m.key}
                  className="scribble-stroke"
                  data-leaving={m.leaving || undefined}
                  style={{ left: m.x, top: m.y, width: m.width, height: m.height, "--from": "0px", "--to": "0px" } as CSSProperties}
                />
              ))}
            </span>,
            document.body,
          )
        : null}
    </aside>
  );
}

/* The point the arrow ends on, in page coordinates: just past the words
   it explains, level with them, or just above an element in a demo. */
function targetPoint(
  note: HTMLElement,
  article: Element,
  anchor?: string,
  target?: string,
): { x: number; y: number; words: Range | null; arrive: "left" | "down" } | null {
  const GAP = 6;
  if (target) {
    const element = article.querySelector(target);
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    /* From above, onto the middle of its top edge: coming in from the
       side, the line would cross the neighbours in the demo. */
    return { x: rect.left + rect.width / 2, y: rect.top - GAP, words: null, arrive: "down" };
  }
  let paragraph = note.nextElementSibling;
  while (paragraph && paragraph.classList.contains("side-note")) paragraph = paragraph.nextElementSibling;
  if (!paragraph) return null;
  const words = anchor ? anchorRange(paragraph, anchor) : null;
  if (anchor && !words) return null;
  const all = document.createRange();
  all.selectNodeContents(paragraph);
  const lines = [...all.getClientRects()];
  /* The line it points at: the anchor's last line, or the first line. */
  const anchorRects = words ? words.getClientRects() : null;
  const line = anchorRects ? anchorRects[anchorRects.length - 1] : lines[0];
  if (!line) return null;
  /* Its right end, past the last word on that line, so the arrow never
     crosses text on its way in. */
  let right = line.right;
  for (const rect of lines) if (Math.abs(rect.top - line.top) < 2) right = Math.max(right, rect.right);
  return { x: right + GAP, y: line.top + line.height / 2, words, arrive: "left" };
}

/* The anchor's words as a range, found in the paragraph's text. */
function anchorRange(paragraph: Element, anchor: string): Range | null {
  const found = findText(paragraph, anchor);
  if (!found) return null;
  const range = document.createRange();
  range.setStart(found.node, found.start);
  range.setEnd(found.node, found.start + anchor.length);
  return range;
}

function findText(root: Element, text: string): { node: Text; start: number } | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const start = node.textContent?.indexOf(text) ?? -1;
    if (start >= 0) return { node: node as Text, start };
  }
  return null;
}

type Mark = { key: string; x: number; y: number; width: number; height: number; leaving?: boolean };

/* One stroke per line the words run over, from their rects on screen. */
function lineMarks(range: Range): Mark[] {
  return mergeLines([...range.getClientRects()]).map((rect, index) => ({ key: String(index), ...rect }));
}
