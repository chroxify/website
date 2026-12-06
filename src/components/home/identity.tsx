import { type CSSProperties, type MouseEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "wouter";
import { buttonClass, Icon } from "@/components/ui";
import { HoverHighlight } from "@/components/ui/hover-highlight";
import { type Social, socials } from "@/content/home";
import { useCopy } from "@/lib/copy";
import { cx } from "@/lib/cx";
import { dodges, NOTES, swap } from "@/lib/dodge";
import { found } from "@/lib/eggs";
import { mailtoAddress } from "@/lib/href";
import { avatarScale, DOCK, SCROLL_ARRIVED, dockProgress, fadeOut, nameScale, textShift } from "@/lib/identity";
import { clickPhoto, wave, wearAfter } from "@/lib/photo";
import { SITE_NAME } from "@/lib/title";
import { Avatar, WornPhoto } from "./avatar";

/* My photo and name at the top of the home page, and the same element in
   the header once the page scrolls: it is sticky, and its top is set so
   that, stuck, the photo sits where the header's own photo sits on every
   other page. On the way there, driven by the scroll itself, the photo
   shrinks from 48px to 22px, the name eases from text-base to text-sm and
   drops to the photo's centre, and the line under it fades out. The
   contact links stay and dock with it, at the header's right. Only transforms and opacity change, written once a frame.

   It must be a direct child of the page's root, so it stays stuck for the
   whole page (a sticky box only sticks inside its parent). */
export function Identity() {
  const sentinel = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const subtitle = useRef<HTMLParagraphElement>(null);
  const contacts = useRef<HTMLDivElement>(null);
  const wear = usePhotoWear();
  const contactLinks = useDodgingContacts();

  useLayoutEffect(() => {
    const el = root.current;
    const mark = sentinel.current;
    if (!el || !mark) return;
    let distance = 1;
    let nameDrop = 0;
    let frame = 0;

    const paint = () => {
      frame = 0;
      const p = dockProgress(window.scrollY, distance);
      const fade = fadeOut(p);
      if (avatar.current) avatar.current.style.scale = `${avatarScale(p)}`;
      if (words.current) words.current.style.translate = `${textShift(p)}px 0`;
      if (name.current) {
        name.current.style.translate = `0 ${p * nameDrop}px`;
        name.current.style.scale = `${nameScale(p)}`;
      }
      const line = subtitle.current;
      if (line) {
        line.style.opacity = `${fade}`;
        line.style.filter = fade < 1 ? `blur(${(1 - fade) * 3}px)` : "";
      }
      el.toggleAttribute("data-docked", p > 0.4);
      // Fully docked it sits exactly where the header's photo and name sit
      // on every other page: a page change then has nothing to glide.
      el.toggleAttribute("data-parked", p >= 0.999);
    };
    const measure = () => {
      const top = Number.parseFloat(getComputedStyle(el).top) || 0;
      distance = mark.getBoundingClientRect().top + window.scrollY - top;
      // offsetTop ignores transforms, so this is the name at rest: how far
      // its centre sits above the photo's.
      const n = name.current;
      if (n) nameDrop = DOCK.avatarRest / 2 - (n.offsetTop + n.offsetHeight / 2);
      paint();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(document.documentElement);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener(SCROLL_ARRIVED, paint);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener(SCROLL_ARRIVED, paint);
    };
  }, []);

  // Docked it is the header's link home, which on the home page means the
  // top of it; at the top it goes nowhere (a second entry for the same
  // page would only make back do nothing).
  function toTop(event: MouseEvent) {
    event.preventDefault();
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <div ref={sentinel} aria-hidden />
      <div ref={root} className="identity arrive" style={{ "--arrive-index": 0 } as CSSProperties}>
        <Link
          href="/"
          aria-current="page"
          onClick={toTop}
          className="identity-link flex min-w-0 items-center gap-3 rounded-pill"
        >
          <div ref={avatar} className="identity-avatar shrink-0" onClick={wear.onClick}>
            <span className="avatar-hello">
              <WornPhoto>
                <Avatar size={DOCK.avatarRest} priority />
              </WornPhoto>
            </span>
          </div>
          <div ref={words} className="identity-words flex min-w-0 flex-col">
            <h1 ref={name} className="identity-name text-base leading-5 font-medium whitespace-nowrap text-fg-4">
              {SITE_NAME}
            </h1>
            <p ref={subtitle} className="truncate text-sm leading-[18px] text-fg-2">
              Design Engineer
            </p>
          </div>
        </Link>
        <div ref={contacts} className="identity-contacts ml-auto shrink-0" onPointerLeave={contactLinks.onLeave}>
          <HoverHighlight className="flex items-center" surfaceClassName="[corner-shape:round]">
            {contactLinks.order.map((social) => (
              <ContactIcon
                key={social.name}
                social={social}
                iconRef={contactLinks.register(social.name)}
                onPointerEnter={social.name === "LinkedIn" ? contactLinks.onLinkedIn : undefined}
              />
            ))}
          </HoverHighlight>
          {contactLinks.note ? (
            <span key={contactLinks.note} aria-hidden className="dodge-note">
              {contactLinks.note}
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
}

/* One way to reach me, as a list button (a ghost button whose fill is the
   row's one sliding surface, so a press draws in only that surface). Mail copies the address
   (and falls back to the mail app when the clipboard refuses); its glyph
   turns into a check while the copy holds. */
function ContactIcon({
  social,
  iconRef,
  onPointerEnter,
}: {
  social: Social;
  iconRef?: (el: HTMLElement | null) => void;
  onPointerEnter?: (event: PointerEvent<HTMLElement>) => void;
}) {
  const address = mailtoAddress(social.href);
  const { result, copy } = useCopy();
  const copied = result === "copied";
  const label = address ? (copied ? "Copied" : `Copy ${address}`) : `${social.name}: ${social.label}`;
  const className = buttonClass({ variant: "list", size: "icon", className: "identity-icon hit-area grid! place-items-center touch:size-9 touch:max-[22.5rem]:size-8" });

  const glyphs = (
    <>
      <Icon
        name={social.icon}
        className={cx(
          "col-start-1 row-start-1 size-3.5 transition-[opacity,filter,scale] duration-(--duration-move) ease-(--ease-emphasized)",
          copied && "scale-50 opacity-0 blur-xs",
        )}
      />
      {address ? (
        <Icon
          name="IconCheckmark1"
          className={cx(
            "check-done col-start-1 row-start-1 size-3.5 transition-[opacity,filter,scale] duration-(--duration-move) ease-(--ease-emphasized)",
            copied ? "scale-100 opacity-100 delay-50" : "scale-50 opacity-0 blur-xs",
          )}
        />
      ) : null}
    </>
  );

  if (address) {
    return (
      <button
        ref={iconRef}
        type="button"
        aria-label={label}
        data-highlight-item=""
        className={className}
        onClick={async () => {
          if ((await copy(address)) === "failed") window.location.href = social.href;
        }}
      >
        {glyphs}
        <span aria-live="polite" className="sr-only">
          {copied ? "Copied" : ""}
        </span>
      </button>
    );
  }
  return (
    <a
      ref={iconRef}
      onPointerEnter={onPointerEnter}
      href={social.href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      data-highlight-item=""
      className={className}
    >
      {glyphs}
    </a>
  );
}

/* My photo, clicked: it waves, as it does when you type "hello". Clicked
   past a few waves it starts to age like an old print, a step a click
   (lib/photo.ts, WornPhoto). Fully worn, it finds the Old photo egg. */
function usePhotoWear() {
  const onClick = () => {
    const clicks = clickPhoto();
    wave();
    if (wearAfter(clicks) === 1) found("worn");
  };
  return { onClick };
}

/* The contact links' order, and LinkedIn's dodge (lib/dodge.ts): when the
   mouse reaches LinkedIn, X trades places with it, both gliding to their
   new spots, and a handwritten note says why. Leaving the links puts them
   back. Positions are measured before and after the swap and each icon
   slides from where it was, so nothing jumps. */
function useDodgingContacts() {
  const [order, setOrder] = useState<readonly Social[]>(socials);
  const [note, setNote] = useState<string | null>(null);
  const count = useRef(0);
  const icons = useRef(new Map<string, HTMLElement>());
  const timer = useRef(0);
  const refs = useRef(new Map<string, (el: HTMLElement | null) => void>());

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const register = (name: string) => {
    let ref = refs.current.get(name);
    if (!ref) {
      ref = (el: HTMLElement | null) => {
        if (el) icons.current.set(name, el);
        else icons.current.delete(name);
      };
      refs.current.set(name, ref);
    }
    return ref;
  };

  const glide = (update: () => void) => {
    const before = new Map([...icons.current].map(([name, el]) => [name, el.getBoundingClientRect().left]));
    /* The hover fill hides while the icons trade places: measured mid-glide
       it would land between them. */
    const contacts = icons.current.values().next().value?.closest<HTMLElement>(".identity-contacts");
    if (contacts) contacts.dataset.gliding = "";
    /* Once every icon has landed, the fill comes back on the icon that is
       under the pointer now, never on a spot measured mid-glide. */
    const land = () => {
      if (!contacts) return;
      delete contacts.dataset.gliding;
      contacts.querySelector(".highlight-surface")?.parentElement?.dispatchEvent(new Event("highlight-sync"));
    };
    flushSync(update);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      land();
      return;
    }
    const moves: Promise<unknown>[] = [];
    for (const [name, el] of icons.current) {
      const dx = (before.get(name) ?? 0) - el.getBoundingClientRect().left;
      if (Math.abs(dx) < 0.5) continue;
      moves.push(
        el.animate([{ translate: `${dx}px 0` }, { translate: "0 0" }], {
          duration: 280,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }).finished.catch(() => undefined),
      );
    }
    void Promise.all(moves).then(land);
  };

  const say = (text: string) => {
    setNote(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNote(null), 1800);
  };

  const onLinkedIn = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    if (!dodges(count.current)) {
      if (count.current === 2) say(NOTES[2]);
      count.current += 1;
      return;
    }
    say(NOTES[count.current] ?? NOTES[0]);
    count.current += 1;
    found("dodge");
    glide(() =>
      setOrder((list) =>
        swap(
          list,
          (s) => s.name === "LinkedIn",
          (s) => s.name === "X / Twitter",
        ),
      ),
    );
  };

  const onLeave = () => {
    if (order !== socials && order.some((s, i) => s !== socials[i])) glide(() => setOrder(socials));
  };

  return { order, note, register, onLinkedIn, onLeave };
}
