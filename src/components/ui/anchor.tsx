import type { AnchorHTMLAttributes } from "react";
import { Link } from "wouter";
import { hrefKind } from "@/lib/href";

export type AnchorProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/* The one way to draw a link: a page of this site goes through the router,
   another site opens in a new tab without handing it this window, and
   anything else (mail, anchors) is a plain <a>. TextLink, a Button with an
   href and a linked Card all render through it. */
export function Anchor({ href, ...props }: AnchorProps) {
  const kind = hrefKind(href);
  if (kind === "route") return <Link href={href} {...props} />;
  if (kind === "external") return <a href={href} target="_blank" rel="noopener noreferrer" {...props} />;
  return <a href={href} {...props} />;
}
