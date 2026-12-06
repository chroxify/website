import { useRef } from "react";
import { CopyButton } from "@/components/article/copy-button";
import { backgroundHex } from "@/lib/color";
import { cx } from "@/lib/cx";
import type { Token, TokenGroup } from "@/lib/tokens";

/* The colour pieces of /design, on their own so a post can show a ramp
   without loading the whole design page: a group of swatches that copy
   their colour, and one card drawn in each theme. */

export function TokenLabel({ name, note }: { name: string; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <code className="truncate text-2xs text-fg-4">{name}</code>
      {note ? <span className="text-2xs text-fg-2">{note}</span> : null}
    </div>
  );
}

export function ColorGroup({ group }: { group: TokenGroup }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col">
        <h3 className="text-sm">{group.title}</h3>
        <p className="text-xs text-fg-2">{group.note}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {group.tokens.map((token) => (
          <ColorSwatch key={token.name} token={token} />
        ))}
      </div>
    </div>
  );
}

/* A swatch with a quiet icon-only copy button in its corner, the one code
   blocks use: it copies the colour's hex as this theme paints it, and
   turns into a check once it has. */
function ColorSwatch({ token }: { token: Token }) {
  const swatch = useRef<HTMLDivElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <div
        ref={swatch}
        className="group relative h-14 rounded-nested shadow-hairline corner-squircle"
        style={{ background: `var(${token.name})` }}
      >
        <CopyButton
          label={`Copy ${token.name.slice(2)}`}
          text={() => (swatch.current ? (backgroundHex(swatch.current) ?? "") : "")}
          className={cx(
            "swatch-copy absolute top-1 right-1 rounded-pill bg-bg-1 shadow-hairline",
            "transition-opacity duration-(--duration-state) ease-out",
            "opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100",
          )}
        />
      </div>
      <TokenLabel name={token.name.slice(2)} note={token.note} />
    </div>
  );
}

export function ThemeSample({ theme }: { theme: "light" | "dark" }) {
  return (
    <div
      data-theme={theme}
      className="flex flex-col gap-4 rounded-surface bg-bg-1 p-5 text-fg-3 shadow-raised corner-squircle"
    >
      <code className="text-2xs text-fg-2">data-theme="{theme}"</code>
      <div className="flex flex-col gap-1">
        <p className="text-lg text-fg-4">Heading in fg-4</p>
        <p className="text-sm">Body copy in fg-3, with a <span className="text-primary-text">link</span>.</p>
        <p className="text-xs text-fg-2">Meta in fg-2</p>
      </div>
      <div className="flex gap-1.5">
        {["--bg-2", "--bg-3", "--bg-4", "--fg-1", "--primary-4"].map((name) => (
          <div
            key={name}
            title={name}
            className="size-6 rounded-pill shadow-hairline"
            style={{ background: `var(${name})` }}
          />
        ))}
      </div>
    </div>
  );
}
