import { Link, useLocation } from "wouter";
import { Avatar, WornPhoto } from "@/components/home/avatar";
import { cx } from "@/lib/cx";
import { headerShowsName } from "@/lib/identity";
import { SITE_NAME } from "@/lib/title";

/* My photo and name, which lead home. On the home page the header leaves
   them out: the page's own photo and name dock into this spot as it
   scrolls (identity.tsx), so there is only ever one.
   Aligned to the page's column. It stays at the top while the page
   scrolls, over a progressive blur that softens what passes under it
   (global.css, Shell). */
export function Header({ columnClass }: { columnClass: string }) {
  const [location] = useLocation();
  const shown = headerShowsName(location);

  return (
    <header className="site-header sticky top-0 z-40 h-(--header-height)">
      <div aria-hidden className="header-blur">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} />
        ))}
      </div>
      <div className={cx(columnClass, "flex h-full items-center pt-(--header-inset-top) text-sm")}>
        <Link
          href="/"
          aria-current={location === "/" ? "page" : undefined}
          aria-hidden={!shown || undefined}
          tabIndex={shown ? undefined : -1}
          data-shown={shown || undefined}
          className="header-name hit-area relative -mx-1 flex items-center gap-2 rounded-pill py-0.5 pr-2 pl-1 font-medium text-fg-4"
        >
          <WornPhoto>
            <Avatar size={22} />
          </WornPhoto>
          <span className="header-name-text">{SITE_NAME}</span>
        </Link>
      </div>
    </header>
  );
}
