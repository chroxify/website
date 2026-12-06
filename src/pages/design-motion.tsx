import { motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { GRAIN_GRADIENT, GRAIN_GRADIENT_DEFAULTS, Shader, type ShaderMode } from "@/components/shader";
import { Button, CardButton, ChipToggle, cardFollow, cardHover } from "@/components/ui";
import { cx } from "@/lib/cx";
import { cssEase, DURATION, EASE, type EaseName, ENTER, SPRING, type SpringName, sampleBezier, slowed } from "@/lib/motion";
import { durations, easings } from "@/lib/tokens";

/* The Motion and Shader sections of /design. Every demo plays on its own
   when clicked; Play runs them all at once, so the curves and springs can
   be compared side by side, and Slow motion stretches each one 4×. */

const EASE_DEMO_MS = 640;
const SLOW = 4;

export const EASE_NAMES = easings.map(
  (token) => token.name.replace("--ease-", "").replace(/-(\w)/g, (_, c: string) => c.toUpperCase()) as EaseName,
);
const SPRING_NAMES = Object.keys(SPRING) as SpringName[];
const ENTER_NAMES = Object.keys(ENTER) as Array<keyof typeof ENTER>;

/* Which demos sit at their end. A click flips one; Play sends every one
   the same way, toward the end unless all are there already. */
function useToggles<Name extends string>(names: readonly Name[]) {
  const [on, setOn] = useState<ReadonlySet<Name>>(new Set());
  const flip = (name: Name) =>
    setOn((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  const setAll = (value: boolean) => setOn(value ? new Set(names) : new Set());
  return { on, flip, setAll, all: on.size === names.length };
}

export function MotionSection() {
  const [slow, setSlow] = useState(false);
  const factor = slow ? SLOW : 1;
  const ease = useToggles(EASE_NAMES);
  const spring = useToggles(SPRING_NAMES);
  /* An enter demo replays when its count goes up. */
  const [entered, setEntered] = useState<Record<string, number>>({});
  const replay = (name: string) => setEntered((current) => ({ ...current, [name]: (current[name] ?? 0) + 1 }));

  const allPlayed = ease.all && spring.all;
  const playAll = () => {
    ease.setAll(!allPlayed);
    spring.setAll(!allPlayed);
    for (const name of ENTER_NAMES) replay(name);
  };

  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-fg-2">
          Five curves, four durations and three springs move everything on this site. Click any demo to play it on
          its own.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <ChipToggle selected={slow} onClick={() => setSlow((value) => !value)}>
            Slow motion
          </ChipToggle>
          <Button variant="secondary" size="sm" onClick={playAll}>
            {allPlayed ? "Play back" : "Play all"}
          </Button>
        </div>
      </div>

      <Block name="Easing" note="Each dot runs its curve, slowed to 640ms so the shape reads.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {easings.map((token, index) => {
            const name = EASE_NAMES[index] as EaseName;
            return (
              <EaseSample
                key={token.name}
                name={name}
                token={token.name}
                note={token.note}
                played={ease.on.has(name)}
                ms={EASE_DEMO_MS * factor}
                onPlay={() => ease.flip(name)}
              />
            );
          })}
        </div>
      </Block>

      <Block name="Duration" note="Set by role, never by feel: a hover takes 120ms wherever it is.">
        <div className="flex flex-col">
          {durations.map((token) => {
            const key = token.name.replace("--duration-", "") as keyof typeof DURATION;
            const ms = Math.round(DURATION[key] * 1000);
            return (
              <div key={token.name} className="flex items-center gap-4 border-b py-2.5 last:border-b-0">
                <code className="w-36 shrink-0 text-2xs text-fg-4">{token.name.slice(2)}</code>
                <div className="relative h-1.5 flex-1">
                  <div
                    className="absolute inset-y-0 left-0 rounded-pill bg-fg-a2"
                    style={{ width: `${(ms / 250) * 100}%` }}
                  />
                </div>
                <span className="w-12 shrink-0 text-right font-mono text-2xs text-fg-2 tabular-nums">{ms}ms</span>
                <span className="hidden w-36 shrink-0 text-2xs text-fg-2 sm:block">{token.note}</span>
              </div>
            );
          })}
        </div>
      </Block>

      <Block name="SPRING" note="For what a hand moves or the pointer drives, set by how long it looks and how far it overshoots.">
        <div className="flex flex-col gap-2">
          {SPRING_NAMES.map((name) => (
            <SpringTrack
              key={name}
              name={name}
              played={spring.on.has(name)}
              factor={factor}
              onPlay={() => spring.flip(name)}
            />
          ))}
        </div>
      </Block>

      <Block name="ENTER" note="How a thing arrives on screen. Click one to bring it in again.">
        <div className="grid grid-cols-3 gap-3">
          {ENTER_NAMES.map((name) => (
            <CardButton
              key={name}
              padding="inset"
              aria-label={`Replay ENTER.${name}`}
              onClick={() => replay(name)}
            >
              <div className="flex h-28 items-center justify-center rounded-nested bg-bg-2 corner-squircle">
                <motion.div
                  key={entered[name] ?? 0}
                  initial={ENTER[name].initial}
                  animate={ENTER[name].animate}
                  transition={slowed(ENTER[name].transition, factor)}
                  className="h-10 w-16 rounded-nested bg-bg-1 shadow-raised corner-squircle"
                />
              </div>
              <DemoCaption label={`ENTER.${name}`} action="Replay" />
            </CardButton>
          ))}
        </div>
      </Block>
    </div>
  );
}

/* The line under a demo card: its name, and what a click does, which
   brightens with the card's hover. */
function DemoCaption({ label, action }: { label: string; action: string }) {
  return (
    <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5 pb-1">
      <code className="truncate text-2xs text-fg-4">{label}</code>
      <span className={cx("text-2xs text-fg-2 transition-colors group-hovered:text-fg-4", cardFollow)}>
        {action}
      </span>
    </div>
  );
}

export function EaseSample({
  name,
  token,
  note,
  played,
  ms,
  onPlay,
}: {
  name: EaseName;
  token: string;
  note?: string;
  played: boolean;
  ms: number;
  onPlay: () => void;
}) {
  const points = Array.from({ length: 49 }, (_, i) => {
    const x = i / 48;
    return `${(x * 100).toFixed(2)},${(100 - sampleBezier(EASE[name], x) * 100).toFixed(2)}`;
  }).join(" ");
  return (
    <CardButton
      padding="none"
      aria-label={`Play ${token.slice(2)}`}
      aria-pressed={played}
      onClick={onPlay}
      className="gap-3 p-4"
    >
      <svg viewBox="-4 -4 108 108" className="aspect-square w-full overflow-visible" aria-hidden>
        <path d="M0 100 L100 0" className="stroke-fg-a1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" fill="none" />
        <rect x="0" y="0" width="100" height="100" className="fill-none stroke-fg-a1" vectorEffect="non-scaling-stroke" />
        <polyline
          points={points}
          fill="none"
          className="stroke-fg-4"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="relative h-3 w-full">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-fg-a1" />
        <div
          className="absolute inset-y-0 left-0 w-[calc(100%-0.75rem)]"
          style={{
            transform: played ? "translateX(100%)" : "translateX(0)",
            transition: `transform ${ms}ms ${cssEase(name)}`,
          }}
        >
          <div className="size-3 rounded-pill bg-fg-4" />
        </div>
      </div>
      <div className="flex min-w-0 flex-col">
        <code className="text-2xs break-all text-fg-4">{token.slice(2)}</code>
        <span className="text-2xs text-fg-2">{note}</span>
      </div>
    </CardButton>
  );
}

export function SpringTrack({
  name,
  played,
  factor,
  onPlay,
}: {
  name: SpringName;
  played: boolean;
  factor: number;
  onPlay: () => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [travel, setTravel] = useState(0);
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    /* The knob runs the rail's inner width: its content box less the knob. */
    const observer = new ResizeObserver(([entry]) => setTravel(Math.max((entry?.contentRect.width ?? 0) - 12, 0)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const spring = SPRING[name];
  return (
    <button
      type="button"
      aria-label={`Play SPRING.${name}`}
      aria-pressed={played}
      onClick={onPlay}
      className={cx(cardHover, "flex w-full items-center gap-4 rounded-pill bg-bg-2 py-2 pr-2 pl-4")}
    >
      <div className="flex w-40 shrink-0 flex-col">
        <code className="text-2xs text-fg-4">SPRING.{name}</code>
        <span className="whitespace-nowrap font-mono text-2xs text-fg-2 tabular-nums">
          {spring.visualDuration}s · bounce {spring.bounce}
        </span>
      </div>
      <div ref={rail} className="flex h-7 flex-1 items-center rounded-pill bg-bg-1 px-2 shadow-hairline">
        <motion.div
          className="size-3 rounded-pill bg-primary-4 shadow-control"
          initial={false}
          animate={{ x: played ? travel : 0 }}
          transition={slowed(spring, factor)}
        />
      </div>
    </button>
  );
}

function Block({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col">
        <h3 className="font-mono text-sm">{name}</h3>
        <p className="text-xs text-fg-2">{note}</p>
      </div>
      {children}
    </div>
  );
}

const MODE_LABEL: Record<ShaderMode, string> = {
  running: "Running",
  paused: "Paused",
  static: "Still (reduced motion)",
  fallback: "CSS still",
};

export function ShaderSection() {
  const [mode, setMode] = useState<ShaderMode>("paused");
  const [forceFallback, setForceFallback] = useState(false);
  const [webgl1, setWebgl1] = useState(false);
  const [pointer, setPointer] = useState(true);

  return (
    <div className="flex flex-col gap-10">
      <Block
        name="Shader"
        note="A slow gradient drawn on the GPU in this page's own colours. It leans toward your pointer, rests when you scroll past, and holds still if you prefer less motion."
      >
        <Shader
          fragment={GRAIN_GRADIENT}
          colors={GRAIN_GRADIENT_DEFAULTS.colors}
          uniforms={GRAIN_GRADIENT_DEFAULTS.uniforms}
          pointer={pointer}
          disabled={forceFallback}
          webgl1={webgl1}
          startTime={24}
          onModeChange={setMode}
          label="A slow grain gradient in the page's own colours"
          className="h-72 rounded-surface shadow-hairline corner-squircle"
        >
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-pill bg-bg-a3 px-2.5 py-1 text-2xs text-fg-3 backdrop-blur-sm">
            <span
              className={cx(
                "size-1.5 rounded-pill",
                mode === "running" ? "bg-primary-4" : mode === "fallback" ? "bg-fg-1" : "bg-fg-2",
              )}
            />
            <span aria-live="polite">{MODE_LABEL[mode]}</span>
          </div>
        </Shader>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-2xs text-fg-2">Try it</span>
          <ChipToggle selected={pointer} onClick={() => setPointer((value) => !value)}>
            Follow pointer
          </ChipToggle>
          <ChipToggle selected={webgl1} onClick={() => setWebgl1((value) => !value)}>
            WebGL1
          </ChipToggle>
          <ChipToggle selected={forceFallback} onClick={() => setForceFallback((value) => !value)}>
            No WebGL
          </ChipToggle>
        </div>
      </Block>

      <Block name="In both themes" note="The same shader under each theme, whatever your device is set to.">
        <div className="grid grid-cols-2 gap-3">
          {(["light", "dark"] as const).map((theme) => (
            <div key={theme} data-theme={theme} className="flex flex-col gap-2">
              <Shader
                fragment={GRAIN_GRADIENT}
                colors={GRAIN_GRADIENT_DEFAULTS.colors}
                uniforms={GRAIN_GRADIENT_DEFAULTS.uniforms}
                startTime={24}
                className="h-36 rounded-surface shadow-hairline corner-squircle"
              />
              <code className="text-2xs text-fg-2">data-theme="{theme}"</code>
            </div>
          ))}
        </div>
      </Block>

      <Block name="Behaviour" note="What every shader on this site does without being asked.">
        <dl className="flex flex-col text-xs">
          {[
            ["Any browser", "Written for WebGL1, so it runs on WebGL2 and on older GPUs alike."],
            ["No WebGL", "Shows a still drawn in CSS from the same colours, with the same grain."],
            ["Pixel ratio", "Draws at most 1.5× your screen's density; the grain hides the rest."],
            ["Offscreen", "Stops drawing outside the viewport and in hidden tabs, and resumes where it stopped."],
            ["Less motion", "With reduced motion on, draws one frame and holds it."],
            ["Theme", "Picks up its colours again the moment the theme changes."],
          ].map(([term, detail]) => (
            <div key={term} className="flex flex-col gap-0.5 border-b py-2.5 last:border-b-0 sm:flex-row sm:gap-6">
              <dt className="shrink-0 font-mono text-2xs text-fg-4 sm:w-32">{term}</dt>
              <dd className="text-fg-2">{detail}</dd>
            </div>
          ))}
        </dl>
      </Block>
    </div>
  );
}
