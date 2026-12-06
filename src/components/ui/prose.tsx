import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

/* Long-form text: plain HTML or Markdown inside gets the reading styles in
   `.prose` (global.css), in the full column, like every page. */
export function Prose({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("prose", className)} {...props} />;
}
