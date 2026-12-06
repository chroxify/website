import { useMemo, useState } from "react";
import { Controls, DemoFrame, Toggle } from "@/components/article";
import { Button } from "@/components/ui";
import { type Party, relayMessages, toolsFor } from "@/lib/case-studies";
import { cx } from "@/lib/cx";

/* The live demos in the Superwall for agents case study. Their rules live
   in lib/case-studies.ts, tested on their own. */

const PARTIES: { id: Party; name: string; where: string }[] = [
  { id: "agent", name: "Coding agent", where: "your terminal" },
  { id: "gateway", name: "Gateway", where: "the one MCP URL" },
  { id: "relay", name: "Relay", where: "one per session" },
  { id: "browser", name: "Editor", where: "your browser tab" },
];

const BASE_TOOLS = ["get_selection", "get_subtree", "update_styles", "set_text_content", "get_screenshot"];

export function RelayDemo() {
  const messages = useMemo(() => relayMessages(BASE_TOOLS), []);
  const [sent, setSent] = useState(0);
  const done = sent === messages.length;
  const column = (party: Party) => PARTIES.findIndex((p) => p.id === party);
  return (
    <DemoFrame
      fill
      height={0}
      caption="The tools live in the browser. The editor introduces itself and lists them the moment it opens a session; the agent meets them only once it pairs, and every call travels to the open tab and back."
      controls={
        <Controls>
          <Button variant="secondary" size="sm" onClick={() => setSent(done ? 0 : sent + 1)}>
            {done ? "Start over" : sent === 0 ? "Open the editor" : "Next message"}
          </Button>
          <span className="ml-auto font-mono text-2xs text-fg-2 tabular-nums">
            {sent} / {messages.length}
          </span>
        </Controls>
      }
    >
      <div className="sw-stage p-3">
      <div className="grid grid-cols-4 gap-2 text-center">
        {PARTIES.map((party) => (
          <div key={party.id} className="sw-card flex flex-col gap-0.5 px-2 py-2">
            <span className="text-xs">{party.name}</span>
            <span className="text-2xs text-(--sw-muted)">{party.where}</span>
          </div>
        ))}
      </div>
      <ol className="relative mt-3 flex flex-col gap-1.5">
        <div className="pointer-events-none absolute inset-0 grid grid-cols-4" aria-hidden>
          {PARTIES.map((party) => (
            <span key={party.id} className="mx-auto w-px bg-(--sw-border-strong) opacity-60" />
          ))}
        </div>
        {messages.map((message, index) => {
          /* Every message is laid out from the start and only revealed, so
             the list is its full height before the first one is sent. */
          const shown = index < sent;
          const a = column(message.from);
          const b = column(message.to);
          const left = Math.min(a, b);
          const span = Math.abs(a - b);
          const rightward = b > a;
          return (
            <li
              key={index}
              aria-hidden={!shown}
              className={cx("relative grid grid-cols-4 items-center", shown ? "relay-message" : "invisible")}
            >
              <div
                className="flex flex-col items-center gap-0.5"
                style={{ gridColumn: `${left + 1} / span ${span + 1}` }}
              >
                <span className="font-mono text-2xs">
                  {rightward ? "" : "← "}
                  {message.label}
                  {rightward ? " →" : ""}
                </span>
                <span className="h-px bg-(--sw-brand)" style={{ width: `${(span / (span + 1)) * 100}%` }} />
                <span className="text-[10px] text-(--sw-muted) text-balance">{message.detail}</span>
              </div>
            </li>
          );
        })}
      </ol>
      </div>
    </DemoFrame>
  );
}

export function SharedToolsDemo() {
  const [added, setAdded] = useState(false);
  const [paired, setPaired] = useState(true);
  const tools = added ? [...BASE_TOOLS, "find_replace"] : BASE_TOOLS;
  return (
    <DemoFrame
      fill
      height={0}
      caption="The sidebar chat and a paired agent read the same list from the open editor. Ship a new tool in the editor and both have it on their next turn, with nothing to install or update."
      controls={
        <Controls>
          <Toggle label="Ship find_replace" checked={added} onChange={setAdded} />
          <Toggle label="Agent paired" checked={paired} onChange={setPaired} />
        </Controls>
      }
    >
      <div className="sw-stage grid grid-cols-2 gap-3 p-3">
        <ToolList title="Sidebar chat" tools={toolsFor(tools, "sidebar", paired)} fresh={added} />
        <ToolList title="Claude Code" tools={toolsFor(tools, "agent", paired)} fresh={added} empty="Not paired" />
      </div>
    </DemoFrame>
  );
}

function ToolList({ title, tools, fresh, empty }: { title: string; tools: readonly string[]; fresh: boolean; empty?: string }) {
  return (
    <div className="sw-card flex flex-col gap-1.5 p-3">
      <span className="text-xs">{title}</span>
      {tools.length === 0 ? (
        <span className="text-2xs text-(--sw-muted)">{empty}</span>
      ) : (
        <ul className="flex flex-col gap-0.5 font-mono text-2xs">
          {tools.map((tool) => (
            <li
              key={tool}
              className={cx(tool === "find_replace" && fresh ? "relay-message text-(--sw-brand)" : "text-[#ffffffb3]")}
            >
              {tool}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
