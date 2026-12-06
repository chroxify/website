import type { CSSProperties } from "react";
import { CraftGrid, ExperienceList, Identity, Intro, ProjectList, WritingList } from "@/components/home";
import { useTitle } from "@/lib/title";

/* My photo and name come first, as their own sticky element that docks
   into the header as the page scrolls (identity.tsx); it has to be a
   direct child of the page's root to stay stuck the whole way down.

   The sections arrive once on load, one after another: each fades in,
   60ms behind the one before (`.arrive` in global.css).
   It is CSS, not Motion, so the home page does not load Motion's
   animation code for one entrance. Under reduced motion it has no
   duration and no delay, so the sections are simply there. */
const sections = [Intro, ExperienceList, ProjectList, WritingList, CraftGrid];

export function HomePage() {
  useTitle();
  return (
    // The photo and name start closer to the top than other pages start
    // their content: about half the usual gap, so the first screen opens
    // on the bio rather than on space.
    <div className="-mt-(--space-page) flex flex-col">
      <Identity />
      <div className="mt-6 flex flex-col gap-(--space-section)">
        {sections.map((Section, index) => (
          <div
            key={index}
            // The bio's preview card opens over the sections below; each
            // section is its own layer while it arrives, so the bio sits on top.
            className={index === 0 ? "arrive relative z-10" : "arrive"}
            style={{ "--arrive-index": index + 1 } as CSSProperties}
          >
            <Section />
          </div>
        ))}
      </div>
    </div>
  );
}
