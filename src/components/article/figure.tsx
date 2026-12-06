import { type ReactNode, useEffect, useRef } from "react";
import { cx } from "@/lib/cx";

/* A still with a caption: an image (or anything drawn) framed on the
   site's soft radius, the caption quiet underneath. Give `src` for an
   image, or children for a drawing. An image keeps its width and height
   so the page does not move when it loads. */
export function Figure({
  src,
  alt = "",
  width,
  height,
  caption,
  className,
  children,
}: {
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  caption?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <figure className={cx("not-prose flex flex-col gap-3", className)}>
      <div className="overflow-hidden rounded-surface bg-bg-2 shadow-hairline corner-squircle">
        {src ? (
          <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" className="block h-auto w-full" />
        ) : (
          children
        )}
      </div>
      {caption ? <figcaption className="px-1 text-xs text-fg-2 text-pretty">{caption}</figcaption> : null}
    </figure>
  );
}

/* A short silent screen recording with a caption, framed like a Figure.
   It loops only while on screen, and under reduced motion it stays on its
   poster until pressed. Its width and height hold its box, so nothing
   moves while it loads. */
export function Clip({
  src,
  poster,
  width,
  height,
  label,
  caption,
}: {
  src: string;
  poster: string;
  width: number;
  height: number;
  label: string;
  caption?: ReactNode;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const node = video.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void node.play().catch(() => {});
      else node.pause();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <Figure caption={caption}>
      <video
        ref={video}
        src={src}
        poster={poster}
        width={width}
        height={height}
        aria-label={label}
        muted
        loop
        playsInline
        preload="none"
        controls={false}
        onClick={(event) => {
          const node = event.currentTarget;
          if (node.paused) void node.play().catch(() => {});
          else node.pause();
        }}
        className="block h-auto w-full"
      />
    </Figure>
  );
}
