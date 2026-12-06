import { Fragment, type ReactNode, useRef } from "react";
import { markFor, previewFor, type RichText as RichTextData } from "@/content/home";
import { TextLink } from "@/components/ui";
import { cx } from "@/lib/cx";
import { useTapCard } from "@/lib/tap-card";
import { HobbyWord } from "./hobby";
import { Mark } from "./mark";
import { PlaceCard } from "./place-card";
import { PreviewCard } from "./preview-card";

/* Draws a run of text with its inline links. With `marks`, a link to a
   place that has a row on the page (Superwall) carries that row's mark
   in place of the external arrow; the mark and the name never wrap
   apart, and a link with a preview (previews in home.ts) opens a card of
   the site on hover, or on a first tap on a touch screen. `linkClass` lets a row lift its links above the row's own
   full-size link. */
export function RichText({
  text,
  marks = false,
  linkClass,
}: {
  text: RichTextData;
  marks?: boolean;
  linkClass?: string;
}) {
  return (
    <>
      {text.map((part, index) => {
        const key = `${index}`;
        if (typeof part === "string") return <Fragment key={key}>{part}</Fragment>;
        if ("hobby" in part) return <HobbyWord key={key} text={part.text} hobby={part.hobby} />;
        if ("place" in part) return <PlaceCard key={key} text={part.text} place={part.place} />;
        const found = marks ? markFor(part.href) : undefined;
        const preview = marks ? previewFor(part.href) : undefined;
        const link = (
          <TextLink
            key={key}
            href={part.href}
            arrow={found ? false : undefined}
            className={cx("font-medium", found && "whitespace-nowrap", linkClass)}
          >
            {found ? <Mark mark={found.mark} name={found.name} size="inline" className="mr-[0.3em] ml-[0.08em]" /> : null}
            {part.text}
          </TextLink>
        );
        return preview ? (
          <PreviewLink key={key} card={<PreviewCard preview={preview} />}>
            {link}
          </PreviewLink>
        ) : (
          link
        );
      })}
    </>
  );
}

/* A link with its preview card. On a touch screen the first tap opens the
   card and a second follows the link (lib/tap-card.ts). */
function PreviewLink({ card, children }: { card: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useTapCard(ref);
  return (
    <span ref={ref} className="preview">
      {children}
      {card}
    </span>
  );
}
