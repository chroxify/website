import { intro } from "@/content/home";
import { RichText } from "./rich-text";

/* The bio, under my photo and name (identity.tsx). The first line is the
   one to read if nothing else is; Superwall carries its mark and a preview
   of the site on hover. */
export function Intro() {
  return (
    <section aria-label="About" className="flex flex-col gap-4">
      {intro.map((paragraph, index) => (
        <p key={index}>
          <RichText text={paragraph} marks />
        </p>
      ))}
    </section>
  );
}
