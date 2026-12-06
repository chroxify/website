import { cx } from "@/lib/cx";
import { ICON_PATHS, type IconName } from "./icon-paths";

/* Every glyph on the site is a Central icon, drawn through this one
   component from paths rendered at build time (scripts/icons.ts). Three
   sizes, as in Shinsa: sm 14px beside small text, md 16px, lg 20px. It
   draws in the current text colour and is hidden from assistive tech
   unless given a label. */
const SIZES = { sm: "size-3.5", md: "size-4", lg: "size-5" } as const;

export function Icon({
  name,
  size = "sm",
  label,
  className,
}: {
  name: IconName;
  size?: keyof typeof SIZES;
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("shrink-0", SIZES[size], className)}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: paths generated from the icon package at build time
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  );
}

export type { IconName };
