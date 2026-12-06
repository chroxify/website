import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

/* Code inside a sentence: a mono run on a faint wash that works on any
   surface. Styles are `.code-inline` in global.css, shared with Markdown. */
export function Code({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <code className={cx("code-inline", className)} {...props} />;
}
