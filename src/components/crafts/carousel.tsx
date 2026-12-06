import { motion } from "motion/react";
import { useState } from "react";
import { ByPointer, DemoFrame, Segmented } from "@/components/article";
import { cx } from "@/lib/cx";
import { SPRING } from "@/lib/motion";
import { carouselTile } from "./logic";
import { PHOTOS } from "./photos";

type Orientation = "horizontal" | "vertical";

const TILE = 136;
const GAP = 8;
/* The photo focused on load: the page's largest paint. It is fetched
   first and decoded with the first frame, so it paints with the text
   rather than a few frames later, after the script has started; its
   neighbours wait their turn. */
const CENTRE = Math.floor(PHOTOS.length / 2);

/* Three photos on one strip: the focused one sits in the middle at full
   size, its neighbours shrink and dim. Click a photo or a dot to focus
   it; the strip runs sideways or up and down. Each photo is placed on
   its own, so turning the strip glides every photo along a straight
   path. The photos fade only where they meet the stage's edge, on all
   four sides, so the fade never jumps when the direction changes; the
   dots sit outside that fade. A neighbour dims by darkening, not by
   turning see-through, so the dot grid never shows through a photo. */
export function Carousel({ orientation = "horizontal" }: { orientation?: Orientation }) {
  const [focused, setFocused] = useState(CENTRE);
  const across = orientation === "horizontal";

  return (
    <div className="absolute inset-0">
      <div className="carousel absolute inset-0">
        {PHOTOS.map((photo, index) => {
          const isFocused = index === focused;
          const place = carouselTile(index, focused, TILE + GAP, across);
          return (
            <motion.button
              key={photo}
              type="button"
              aria-label={`Photo ${index + 1}`}
              aria-current={isFocused ? "true" : undefined}
              onClick={() => setFocused(index)}
              initial={false}
              animate={{
                x: place.x,
                y: place.y,
                scale: isFocused ? 1.1 : 0.85,
                filter: isFocused ? "brightness(1) saturate(1)" : "brightness(0.62) saturate(0.6)",
              }}
              transition={SPRING.smooth}
              className={cx(
                "absolute top-1/2 left-1/2 overflow-hidden rounded-nested bg-bg-3 shadow-hairline corner-squircle",
                !isFocused && "cursor-pointer",
              )}
              style={{ width: TILE, height: TILE, marginLeft: -TILE / 2, marginTop: -TILE / 2, zIndex: isFocused ? 1 : 0 }}
            >
              <img
                src={photo}
                alt=""
                width={TILE}
                height={TILE}
                draggable={false}
                decoding={index === CENTRE ? "sync" : "async"}
                fetchPriority={index === CENTRE ? "high" : "low"}
                className="size-full object-cover select-none"
              />
            </motion.button>
          );
        })}
      </div>

      <motion.div
        layout
        transition={SPRING.smooth}
        className={cx(
          "absolute flex gap-1.5",
          across ? "bottom-3 left-1/2 -translate-x-1/2 flex-row" : "top-1/2 right-3 -translate-y-1/2 flex-col",
        )}
      >
        {PHOTOS.map((photo, index) => {
          const isFocused = index === focused;
          const long = isFocused ? 20 : 8;
          return (
            <motion.button
              key={photo}
              layout
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={() => setFocused(index)}
              initial={false}
              animate={across ? { width: long, height: 8 } : { width: 8, height: long }}
              transition={SPRING.smooth}
              className={cx(
                "cursor-pointer rounded-pill transition-colors duration-(--duration-move)",
                isFocused ? "bg-fg-3" : "bg-fg-1 hover:bg-fg-2",
              )}
            />
          );
        })}
      </motion.div>
    </div>
  );
}

export function CarouselDemo() {
  const [orientation, setOrientation] = useState<Orientation>("horizontal");
  return (
    <DemoFrame
      height={460}
      caption={<ByPointer mouse="Click a photo or a dot." touch="Tap a photo or a dot." />}
      corner={
        <Segmented
          label="Direction"
          hideLabel
          value={orientation}
          onChange={setOrientation}
          options={[
            { value: "horizontal", label: "Across" },
            { value: "vertical", label: "Down" },
          ]}
        />
      }
    >
      <Carousel orientation={orientation} />
    </DemoFrame>
  );
}
