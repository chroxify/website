import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { Eggs } from "./eggs";
import { Footer } from "./footer";
import { Header } from "./header";
import { Screensaver } from "./screensaver";

/* The frame around every page: a skip link, the header, the page in its
   column, and the footer. Every page reads in the same column, and the
   header and footer share it so their edges line up with the page's. */
export function Shell({ children }: { children: ReactNode }) {
  /* Where a page starts, and where back and forward return to, is
     lib/scroll-memory.ts's job. */
  const columnClass = "column";

  return (
    <div className="site-root flex min-h-dvh flex-col">
      <a
        href="#main"
        className="skip-link rounded-pill bg-bg-1 px-3 py-1.5 text-sm text-fg-4 shadow-raised"
      >
        Skip to content
      </a>
      <Header columnClass={columnClass} />
      <main id="main" tabIndex={-1} className={cx(columnClass, "flex-1 pt-(--space-page)")}>
        {children}
      </main>
      <Footer columnClass={columnClass} />
      <Screensaver />
      <Eggs />
    </div>
  );
}
