import { useRef } from "react";
import { craftUrl } from "@/content/assets";
import { crafts as sources } from "@/content/collections";
import type { CraftMeta } from "@/content/frontmatter";
import { cx } from "@/lib/cx";
import { formatPostDate as formatMonth } from "@/lib/period";
import { PointerPreview } from "./pointer-preview";
import { Leader, RowItem, RowMeta, RowName, Rows } from "./row";
import { Count, Section } from "./section";

/* Small interface studies (content/crafts), newest first, as compact rows
   like Writing: title, what it is, dots to the month. On a pointer that can hover, a small still of
   the demo floats beside the pointer while it is over the list (see
   PointerPreview); a phone simply opens the page. */
const crafts = sources.map((source) => source.meta);

const stills = crafts.flatMap((craft) => {
  const src = craftUrl(craft.image);
  const darkSrc = craft.darkImage ? craftUrl(craft.darkImage) : undefined;
  return src ? [{ key: craft.slug, src, ...(darkSrc ? { darkSrc } : {}) }] : [];
});

/* The home page's Experiments; /crafts shows the same list under its own
   name. */
export function CraftGrid({ id = "experiments", title = "Experiments" }: { id?: string; title?: string }) {
  const list = useRef<HTMLDivElement>(null);
  return (
    <Section id={id} title={title} aside={<Count value={crafts.length} label={title.toLowerCase()} />}>
      <div ref={list}>
        <Rows label={title}>
          {crafts.map((craft) => (
            <RowItem key={craft.slug} dense>
              <div data-preview={craft.slug} className="flex min-w-0 items-baseline gap-2 text-sm">
                <RowName href={`/crafts/${craft.slug}`} external={false} className="text-fg-4">
                  {craft.title}
                </RowName>
                <span className="hidden min-w-0 truncate text-fg-2 sm:inline">{craft.description}</span>
                <Leader />
                <RowMeta>
                  <time dateTime={craft.date}>{formatMonth(craft.date)}</time>
                </RowMeta>
              </div>
            </RowItem>
          ))}
        </Rows>
      </div>
      <PointerPreview list={list} variant="still" items={stills} />
    </Section>
  );
}

/* A craft's still, in the theme the page shows. A still with a dark
   version (`darkImage`, drawn on the dark tile's fill) carries both and CSS
   shows one (`.craft-still` in global.css); the rest are one shot on white
   that CSS multiplies in light and inverts in dark. Only the shown image
   loads: a hidden lazy image is never fetched. */
export function CraftStill({
  craft,
  className,
  alt = "",
  width,
  height,
  lazy = true,
}: {
  craft: Pick<CraftMeta, "image" | "darkImage">;
  className?: string;
  alt?: string;
  width: number;
  height: number;
  lazy?: boolean;
}) {
  const shared = {
    width,
    height,
    loading: lazy ? ("lazy" as const) : undefined,
    decoding: "async" as const,
    draggable: false,
  };
  return (
    <>
      <img
        {...shared}
        src={craftUrl(craft.image)}
        alt={alt}
        data-has-dark={craft.darkImage ? "" : undefined}
        className={cx("craft-still", className)}
      />
      {craft.darkImage && (
        <img
          {...shared}
          src={craftUrl(craft.darkImage)}
          alt={alt}
          className={cx("craft-still-dark", className)}
        />
      )}
    </>
  );
}
