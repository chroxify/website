import { previewUrl } from "@/content/assets";
import { markFor, type Preview } from "@/content/home";
import { Icon } from "@/components/ui";
import { Mark } from "./mark";

/* The card that opens under a bio link on hover or keyboard focus (CSS
   only: `.preview` in global.css). A still of the site, its mark, name and
   domain, one line on what it is, and a few facts. It repeats what the
   link already says, so screen readers and the keyboard skip it. Only the
   still is a link: under the pointer the link-out arrow rises into its
   centre, and a click opens the site in a new tab. The text below is
   plain and selectable, and nothing on the card gives on a press.
   Everything inside is a span: it lives inside a paragraph. */
export function PreviewCard({ preview }: { preview: Preview }) {
  const image = previewUrl(preview.file);
  const mark = markFor(preview.href);
  return (
    <span aria-hidden className="preview-card">
      <span className="block w-72 rounded-[1.125rem] bg-bg-1 p-1.5 text-left text-sm leading-normal font-normal whitespace-normal text-fg-2 shadow-raised select-text">
        {image ? (
          <a
            href={preview.href}
            target="_blank"
            rel="noreferrer"
            tabIndex={-1}
            draggable={false}
            // A click goes through without focusing it: the card is hidden
            // from assistive tech, so it must never hold focus.
            onMouseDown={(event) => event.preventDefault()}
            className="preview-link relative block cursor-pointer overflow-hidden rounded-[0.75rem] select-none"
          >
            <img
              src={image}
              alt=""
              width={640}
              height={320}
              // Hidden until hover, so it never competes with the first
              // paint; warm-images.ts has it decoded by then.
              fetchPriority="low"
              decoding="async"
              draggable={false}
              className="preview-still block aspect-2/1 w-full rounded-[0.75rem] object-cover object-top"
            />
            <span className="absolute inset-0 grid place-items-center">
              <span className="preview-open grid size-8 place-items-center rounded-full bg-bg-1/85 text-fg-4 shadow-raised backdrop-blur-sm">
                <Icon name="IconArrowUpRight" className="size-3.5" />
              </span>
            </span>
          </a>
        ) : null}
        <span className="block px-2 pt-2.5 pb-1.5">
          <span className="flex items-center gap-2">
            {mark ? <Mark mark={mark.mark} name={mark.name} /> : null}
            <span className="font-medium text-fg-4">{preview.name}</span>
            <span className="ml-auto text-xs text-fg-1">{preview.domain}</span>
          </span>
          <span className="mt-1.5 block text-pretty">{preview.line}</span>
          {preview.facts.length > 0 ? (
            <span className="mt-2.5 flex flex-wrap gap-1">
              {preview.facts.map((fact) => (
                <span key={fact} className="rounded-pill bg-bg-2 px-2 py-0.5 text-xs text-fg-3">
                  {fact}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </span>
    </span>
  );
}
