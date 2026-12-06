import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

/* A hairline rule. With a label it breaks around a small mono caption;
   vertical stands between inline items and takes their height. */
export function Divider({
  label,
  orientation = "horizontal",
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { label?: string; orientation?: "horizontal" | "vertical" }) {
  if (orientation === "vertical") {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cx("w-px self-stretch bg-hairline", className)}
        {...props}
      />
    );
  }
  if (!label) {
    return <div role="separator" className={cx("h-px w-full bg-hairline", className)} {...props} />;
  }
  return (
    <div role="separator" className={cx("flex w-full items-center gap-3", className)} {...props}>
      <span className="h-px flex-1 bg-hairline" />
      <span className="font-mono text-2xs text-fg-2 uppercase">{label}</span>
      <span className="h-px flex-1 bg-hairline" />
    </div>
  );
}
