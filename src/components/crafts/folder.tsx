import { motion, type Variants } from "motion/react";
import { useState } from "react";
import { ByPointer, DemoFrame } from "@/components/article";
import { FOLDER_PHOTOS } from "./photos";
import { useCanHover } from "./use-hover";

/* The macOS folder: its own blues, the one place the demos draw outside
   the site's ramps, because it is a picture of a thing. Each blue has a
   deeper twin for the dark theme, so the folder sits in the page instead
   of glowing off it. */
const TAB = "light-dark(#218bcf, #1c6fa6)";
const BACK = "linear-gradient(to bottom, light-dark(#218bcf, #1c6fa6), light-dark(#57addb, #3d8fc2))";
const FRONT = "linear-gradient(to bottom, light-dark(#73d7ff, #62c3ee), light-dark(#6bcbf3, #4fb0de))";
const RADIUS = 10;

type State = "rest" | "hover" | "open";

const back: Variants = { hover: { y: 8 } };
const frontLeft: Variants = {
  hover: { skewX: 3, x: -4, y: 2 },
  open: { skewX: 0, x: 0, y: 0, transition: { delay: 0.15 } },
};
const frontRight: Variants = {
  hover: { skewX: -3, x: 4, y: 2 },
  open: { skewX: 0, x: 0, y: 0, transition: { delay: 0.15 } },
};
/* The folder's drop is a long way (220px): over a quarter second it read
   as a jump, so it travels for 0.6s on a soft ease-out, and settles back
   up a little quicker when it closes. */
const DROP_EASE = [0.32, 0.72, 0, 1] as const;
const whole: Variants = {
  rest: { y: 0, scale: 1, transition: { duration: 0.45, ease: DROP_EASE } },
  /* Opening, the folder drops to the stage's bottom edge and grows, so
     the stage cuts it off and the photos have the room above it. */
  open: { y: 220, scale: 1.3, transition: { delay: 0.08, duration: 0.6, ease: DROP_EASE } },
};
const label: Variants = { hover: { y: 2 } };

const PHOTO_SPRING = { type: "spring", stiffness: 125, damping: 13, mass: 0.8 } as const;

/* Each photo's lean: the first tips left, the rest right, more as they go. */
const lean = (index: number) => (index === 0 ? -1 : index);

function photo(index: number): Variants {
  return {
    rest: { rotate: lean(index) * 2, x: (index + 1) * 4, y: 21, scale: 0.5 },
    hover: { rotate: lean(index) * 5, x: (index + 1) * 6, y: -16, scale: 1.3 },
    open: {
      rotate: lean(index) * 5,
      x: index % 2 === 0 ? -((index + 2) / 2) * 15 + 15 : ((index + 1) / 2) * 15 + 15,
      y: -(10 - index * 2) * 16,
      scale: 1.3,
      transition: { type: "spring", stiffness: 120, damping: 15, mass: 0.8 },
    },
  };
}

function Strips() {
  return (
    <div className="mb-2 flex w-full flex-col gap-1 opacity-20">
      <span className="h-0.5 w-full bg-[#fff]" />
      <span className="h-0.5 w-full bg-[#fff]" />
    </div>
  );
}

/* A folder that opens on hover and fans its photos out on a click. On a
   touch screen the first tap opens it and the second fans the photos. */
export function Folder() {
  const canHover = useCanHover();
  const [state, setState] = useState<State>("rest");

  function onClick() {
    if (canHover) setState((now) => (now === "open" ? "rest" : "open"));
    else setState((now) => (now === "rest" ? "hover" : now === "hover" ? "open" : "rest"));
  }

  return (
    <motion.button
      type="button"
      aria-label={state === "open" ? "Close the folder" : "Open the folder"}
      aria-expanded={state === "open"}
      className="group flex w-32 cursor-pointer flex-col items-center rounded-[10px]"
      initial={false}
      animate={state}
      whileHover={state === "rest" ? "hover" : undefined}
      whileFocus={state === "rest" ? "hover" : undefined}
      variants={whole}
      onClick={onClick}
    >
      <span className="relative block h-24 w-32">
      {/* The back: the tab, then the body it rises from. */}
      <motion.span
        className="absolute top-0 left-0 h-3 w-12 [clip-path:polygon(0%_0%,50%_0%,100%_100%,0%_100%)]"
        style={{ background: TAB, borderTopLeftRadius: 6, borderTopRightRadius: 6 }}
        variants={back}
      />
      <motion.span
        className="absolute inset-x-0 top-2 h-16"
        style={{ background: BACK, borderRadius: RADIUS, borderTopLeftRadius: 0 }}
        variants={back}
      />

      {/* What is inside: three photos, tucked behind the front at rest. */}
      <span className="absolute inset-y-0 left-5 z-20">
        {FOLDER_PHOTOS.map((src, index) => (
          <motion.span
            key={src}
            className="absolute top-0 left-0 overflow-hidden bg-bg-3 shadow-raised"
            style={{ zIndex: 10 - index, width: 55, height: 70, borderRadius: 4 }}
            variants={photo(index)}
            transition={PHOTO_SPRING}
          >
            <img src={src} alt="" draggable={false} decoding="async" className="size-full object-cover" />
          </motion.span>
        ))}
      </span>

      {/* The front's shadow falls on the photos, then the front's two
          halves, which part on hover. */}
      <span
        className="pointer-events-none absolute inset-x-0 top-[18px] bottom-0 z-20 shadow-[0_-1px_10px_0_rgb(0_0_15/0.25)]"
        style={{ borderRadius: RADIUS }}
      />
      <span className="absolute inset-0 z-30">
        <motion.span
          className="absolute bottom-0 left-0 flex h-[calc(90%-0.5rem)] w-3/4 flex-col-reverse overflow-hidden"
          style={{ background: FRONT, originY: 1, borderTopLeftRadius: RADIUS, borderBottomLeftRadius: RADIUS }}
          variants={frontLeft}
        >
          <Strips />
        </motion.span>
        <motion.span
          className="absolute right-0 bottom-0 flex h-[calc(90%-0.5rem)] w-3/4 flex-col-reverse overflow-hidden"
          style={{ background: FRONT, originY: 1, borderTopRightRadius: RADIUS, borderBottomRightRadius: RADIUS }}
          variants={frontRight}
        >
          <Strips />
        </motion.span>
      </span>

      </span>
      <motion.span
        className="flex flex-col items-center pt-2 text-xs leading-4 font-medium text-fg-4"
        variants={label}
      >
        Images
        <span className="text-2xs leading-4 font-normal text-fg-2">3 items</span>
      </motion.span>
    </motion.button>
  );
}

export function FolderDemo() {
  return (
    <DemoFrame
      height={440}
      caption={
        <ByPointer
          mouse="Hover to peek, click to open."
          touch="Tap to peek, tap again to open."
        />
      }
    >
      <Folder />
    </DemoFrame>
  );
}
