import { Icon } from "@/components/ui";
import { markUrl } from "@/content/assets";
import { type Mark as MarkData, monogram } from "@/content/home";
import { cx } from "@/lib/cx";

/* The small mark beside a name, shaped like an app icon: continuous
   corners at about two fifths of its size and a faint edge (`.mark` in
   global.css). Every icon file is square and full-bleed, so these corners
   are the only ones drawn. `row` is the 18px mark at the start of a row,
   `tile` the 32px mark of a project, and `inline` sits in a line of text
   at the row mark's exact 18px and corners, centred on the lowercase letters. A glyph mark (GitHub) is the Central icon on a quiet tile; a
   site with no icon gets a tile with the name's first letter.

   The inline mark is a plain inline image, not a flex box, and it is
   selectable: a box that cannot be selected splits a paragraph's
   selection in two, so a triple-click stopped right before it. Its alt
   text is empty, so copying the line copies only the words. */
export function Mark({
  mark,
  name,
  size = "row",
  className,
}: {
  mark: MarkData;
  name: string;
  size?: "row" | "tile" | "inline";
  className?: string;
}) {
  const url = mark.kind === "image" ? markUrl(mark.file) : undefined;
  const shape = cx(
    "mark",
    size === "row"
      ? "size-4.5 rounded-[0.4375rem]"
      : size === "tile"
        ? "size-8 rounded-[0.8125rem]"
        : "size-4.5 rounded-[0.4375rem] align-[-0.225em]",
  );

  if (url && size === "inline") {
    return (
      <img
        src={url}
        alt=""
        width={18}
        height={18}
        decoding="async"
        draggable={false}
        className={cx("inline-block", shape, className)}
      />
    );
  }
  if (url) {
    return (
      <img
        src={url}
        alt=""
        aria-hidden
        width={size === "tile" ? 32 : 18}
        height={size === "tile" ? 32 : 18}
        decoding="async"
        draggable={false}
        className={cx("block shrink-0", shape, className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 items-center justify-center font-medium leading-none",
        /* GitHub's mark sits on its own black, as it does everywhere else. */
        mark.kind === "glyph" ? "bg-[#000] text-[#fff]" : "bg-bg-3 text-fg-4",
        shape,
        size === "row" || size === "inline" ? "text-[0.625rem]" : "text-sm",
        className,
      )}
    >
      {mark.kind === "glyph" ? <Icon name={mark.icon} className="size-[66%]" /> : monogram(name)}
    </span>
  );
}
