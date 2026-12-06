import { cx } from "@/lib/cx";

export type PropRow = {
  name: string;
  type: string;
  default?: string;
  required?: boolean;
  description: string;
};

/* A component's props: name, type and default in a row, what it does
   underneath the name. Wide types wrap rather than push the table off a
   phone screen. */
export function PropsTable({ rows, className }: { rows: PropRow[]; className?: string }) {
  return (
    <div className={cx("not-prose overflow-x-auto rounded-surface bg-bg-1 shadow-hairline corner-squircle", className)}>
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="text-2xs text-fg-2">
            <th scope="col" className="px-4 pt-3 pb-2 font-normal">
              Prop
            </th>
            <th scope="col" className="px-4 pt-3 pb-2 font-normal">
              Type
            </th>
            <th scope="col" className="px-4 pt-3 pb-2 text-right font-normal">
              Default
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t align-top">
              <th scope="row" className="px-4 py-3 font-normal">
                <span className="flex items-center gap-1.5 font-mono text-xs text-fg-4">
                  {row.name}
                  {row.required ? (
                    <span className="text-primary-text" title="Required">
                      *
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block max-w-[34ch] text-xs text-fg-2 text-pretty">{row.description}</span>
              </th>
              <td className="px-4 py-3 font-mono text-xs break-words text-fg-3">{row.type}</td>
              <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap text-fg-2">
                {row.default ?? "–"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
