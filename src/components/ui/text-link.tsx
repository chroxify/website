import { hrefKind } from "@/lib/href";
import { cx } from "@/lib/cx";
import { Anchor, type AnchorProps } from "./anchor";

export type TextLinkTone = "default" | "accent" | "quiet";

/* A link inside text, never underlined. default is the brightest ink and
   eases back to 72% on hover; accent is the blue; quiet is meta text that
   brightens to ink when pointed at. A link to another site carries an arrow that leans out
   on hover. Styles are `.link` in global.css, shared with Markdown links. */
export function TextLink({
  tone = "default",
  arrow,
  className,
  children,
  ...props
}: AnchorProps & { tone?: TextLinkTone; arrow?: boolean }) {
  const showArrow = arrow ?? hrefKind(props.href) === "external";
  return (
    <Anchor data-tone={tone} className={cx("link", className)} {...props}>
      {children}
      {showArrow ? (
        <span aria-hidden className="link-arrow">
          ↗
        </span>
      ) : null}
    </Anchor>
  );
}
