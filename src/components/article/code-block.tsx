import { type HTMLAttributes, isValidElement, type ReactNode, useRef } from "react";
import { cx } from "@/lib/cx";
import { CopyButton } from "./copy-button";
import { languageLabel } from "./logic";

type PreProps = HTMLAttributes<HTMLPreElement> & { "data-title"?: string; children?: ReactNode };

/* A fenced code block from MDX: Shiki has already coloured it at build
   time (each token carries its light and dark colour; global.css picks
   one). This adds the bar over it, with the file name or language and a
   copy button that copies the code as written. */
export function CodeBlock({ children, className, style, "data-title": title, ...props }: PreProps) {
  const pre = useRef<HTMLPreElement>(null);
  const codeClass = isValidElement<{ className?: string }>(children) ? children.props.className : undefined;
  const language = languageLabel(codeClass);
  return (
    <div className="code-block not-prose">
      <div className="code-block-bar">
        <span className="flex min-w-0 items-center gap-2">
          {title ? <span className="truncate text-fg-3">{title}</span> : null}
          {language ? <span className="shrink-0 text-fg-2">{language}</span> : null}
        </span>
        <CopyButton text={() => pre.current?.textContent ?? ""} />
      </div>
      <pre ref={pre} className={cx("code-block-pre", className)} style={style} {...props}>
        {children}
      </pre>
    </div>
  );
}
