import { type CSSProperties, type ReactNode, useSyncExternalStore } from "react";
import avatarUrl from "@/assets/me/avatar.webp";
import { cx } from "@/lib/cx";
import { avatarReady } from "@/lib/avatar-ready";
import { photoClicks, subscribePhoto, wearAfter, wornMask } from "@/lib/photo";

/* My photo: a rounded square (a plain radius, 28% of its side, so the
   38px photo and the header's 22px one share one shape) with a faint inner
   edge, so it keeps its shape on either page colour. `alt` is empty where the name stands beside it. */
/* `priority`: the home page's photo is its largest paint, so it asks the
   browser to fetch it first. */
const BACKING = `url("${avatarUrl}")`;
/* Start the shared decode as soon as this module loads. */
if (typeof window !== "undefined") void avatarReady();

export function Avatar({
  size,
  className,
  alt = "",
  priority = false,
}: {
  size: number;
  className?: string;
  alt?: string;
  priority?: boolean;
}) {
  return (
    <img
      src={avatarUrl}
      alt={alt}
      width={size}
      height={size}
      decoding="sync"
      fetchPriority={priority ? "high" : undefined}
      draggable={false}
      /* The same picture painted behind the <img>: if the element is ever
         caught before its own pixels draw (a page transition's snapshot,
         a fresh mount), the backing shows the photo, never an empty square. */
      style={{ width: size, height: size, backgroundImage: BACKING }}
      className={cx("avatar block shrink-0 select-none rounded-[28%] bg-bg-2 bg-cover bg-center object-cover", className)}
    />
  );
}

/* My photo as worn as this visit has made it (lib/photo.ts): clicked too
   often it ages like an old print, and the wear follows you to every
   page, so the header's small photo carries it too. */
export function WornPhoto({ children, className }: { children: ReactNode; className?: string }) {
  const level = useSyncExternalStore(
    subscribePhoto,
    () => wearAfter(photoClicks()),
    () => 0,
  );
  const style = level > 0 ? ({ "--wear": level, "--worn-mask": wornMask(level) } as CSSProperties) : undefined;
  return (
    <span className={cx("photo", className)} data-worn={level > 0 || undefined} style={style}>
      {children}
      <span aria-hidden className="avatar-age" />
    </span>
  );
}
