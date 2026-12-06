import { type CSSProperties, useState } from "react";
import { Controls, DemoFrame, Segmented, Slider, Toggle } from "@/components/article";
import { GRAIN_GRADIENT, GRAIN_GRADIENT_DEFAULTS, Shader, type ShaderMode } from "@/components/shader";
import { Button, CardButton } from "@/components/ui";
import { cx } from "@/lib/cx";
import { type EaseName, SPRING, type SpringName } from "@/lib/motion";
import { colorGroups, easings, typeScale } from "@/lib/tokens";
import { ColorGroup } from "@/pages/design-colour";
import { EASE_NAMES, EaseSample, SpringTrack } from "@/pages/design-motion";

/* The live demos in "A design system, in public". Each is a piece of
   /design in a demo frame, with controls that drive it, so the post and
   the reference page can never show two different systems. */

type Theme = "system" | "light" | "dark";
const THEMES = [
  { value: "system", label: "Yours" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

function themeAttr(theme: Theme) {
  return theme === "system" ? undefined : theme;
}

/* The two neutral ramps, in either theme. A swatch copies its colour. */
export function RampDemo() {
  const [theme, setTheme] = useState<Theme>("system");
  const groups = colorGroups.filter((group) => group.title === "Surfaces" || group.title === "Foregrounds");
  return (
    <DemoFrame
      height={0}
      fill
      caption="Click a swatch to copy its colour as the theme above paints it."
      controls={
        <Controls>
          <Segmented label="Theme" value={theme} onChange={setTheme} options={[...THEMES]} />
        </Controls>
      }
    >
      <div
        data-theme={themeAttr(theme)}
        className="flex w-full flex-col gap-8 rounded-nested bg-(--background) p-4 text-fg-3 shadow-hairline corner-squircle"
      >
        {groups.map((group) => (
          <ColorGroup key={group.title} group={group} />
        ))}
      </div>
    </DemoFrame>
  );
}

/* One line set at any step of the scale, with its line box shown. */
export function TypeDemo() {
  const [step, setStep] = useState(4);
  const [box, setBox] = useState(false);
  const size = typeScale[typeScale.length - 1 - step] ?? typeScale[0]!;
  return (
    <DemoFrame
      caption={`${size.metrics} · ${size.use}. Tracking tightens a little at every step up.`}
      controls={
        <Controls>
          <Slider
            label="Size"
            value={step}
            min={0}
            max={typeScale.length - 1}
            onChange={setStep}
            format={() => size.name.replace("--text-", "")}
          />
          <Toggle label="Line box" checked={box} onChange={setBox} />
        </Controls>
      }
    >
      <p
        className={cx(
          size.utility,
          "max-w-[18ch] text-center text-balance text-fg-4 transition-colors",
          box && "bg-primary-a1 shadow-[inset_0_0_0_1px_var(--primary-a2)]",
        )}
      >
        Minimal, with every detail considered
      </p>
    </DemoFrame>
  );
}

/* The press, held and magnified: the fill draws in, the label stays. */
export function PressDemo() {
  const [scale, setScale] = useState(1);
  const [hold, setHold] = useState(false);
  const style = {
    "--press-inset-x": `${scale}px`,
    "--press-inset-y": `${scale / 2}px`,
  } as CSSProperties;
  const demo = hold ? "press" : undefined;
  return (
    <DemoFrame
      caption="Press a button, or hold one with the switch. Turn the inset up to see what moves: only the fill."
      controls={
        <Controls>
          <Slider label="Inset" value={scale} min={1} max={8} onChange={setScale} format={(value) => `${value}×`} />
          <Toggle label="Hold" checked={hold} onChange={setHold} />
        </Controls>
      }
    >
      <div style={style} className="flex flex-wrap items-center justify-center gap-3">
        <Button data-demo={demo}>Primary</Button>
        <Button variant="secondary" data-demo={demo}>
          Secondary
        </Button>
        <Button variant="ghost" data-demo={demo}>
          Ghost
        </Button>
      </div>
    </DemoFrame>
  );
}

type State = "rest" | "hover" | "press";

/* One hover for a button and a card: the same fill, the same edge. */
export function HoverDemo() {
  const [state, setState] = useState<State>("hover");
  const demo = state === "rest" ? undefined : state === "press" ? "hover press" : "hover";
  return (
    <DemoFrame
      caption="A secondary button and a card take the same hover fill and edge, eased over the same 120ms."
      controls={
        <Controls>
          <Segmented
            label="State"
            value={state}
            onChange={setState}
            options={[
              { value: "rest", label: "Rest" },
              { value: "hover", label: "Hover" },
              { value: "press", label: "Press" },
            ]}
          />
        </Controls>
      }
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        <Button variant="secondary" data-demo={demo}>
          Secondary
        </Button>
        <CardButton data-demo={demo} className="w-full text-left">
          <span className="text-sm text-fg-4">A card</span>
          <span className="text-xs text-fg-2">Its hover is the button's, at its own radius.</span>
        </CardButton>
      </div>
    </DemoFrame>
  );
}

/* The five curves; click one to run it, or run them all. */
export function EasingDemo() {
  const [played, setPlayed] = useState<ReadonlySet<EaseName>>(new Set());
  const [slow, setSlow] = useState(false);
  const all = played.size === EASE_NAMES.length;
  const flip = (name: EaseName) =>
    setPlayed((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  return (
    <DemoFrame
      height={0}
      fill
      caption="Each dot runs its curve over 640ms, slowed so the shape reads."
      controls={
        <Controls>
          <Toggle label="Slow motion" checked={slow} onChange={setSlow} />
          <Button variant="secondary" size="sm" onClick={() => setPlayed(all ? new Set() : new Set(EASE_NAMES))}>
            {all ? "Play back" : "Play all"}
          </Button>
        </Controls>
      }
    >
      <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
        {easings.map((token, index) => {
          const name = EASE_NAMES[index] as EaseName;
          return (
            <EaseSample
              key={token.name}
              name={name}
              token={token.name}
              note={token.note}
              played={played.has(name)}
              ms={640 * (slow ? 4 : 1)}
              onPlay={() => flip(name)}
            />
          );
        })}
      </div>
    </DemoFrame>
  );
}

const SPRING_NAMES = Object.keys(SPRING) as SpringName[];

/* The three springs, side by side. */
export function SpringDemo() {
  const [played, setPlayed] = useState<ReadonlySet<SpringName>>(new Set());
  const [slow, setSlow] = useState(false);
  return (
    <DemoFrame
      height={0}
      fill
      caption="Click a rail to send its knob across. Each spring is set by how long it looks and how far it overshoots."
      controls={
        <Controls>
          <Toggle label="Slow motion" checked={slow} onChange={setSlow} />
        </Controls>
      }
    >
      <div className="flex w-full flex-col gap-2">
        {SPRING_NAMES.map((name) => (
          <SpringTrack
            key={name}
            name={name}
            played={played.has(name)}
            factor={slow ? 4 : 1}
            onPlay={() =>
              setPlayed((current) => {
                const next = new Set(current);
                if (next.has(name)) next.delete(name);
                else next.add(name);
                return next;
              })
            }
          />
        ))}
      </div>
    </DemoFrame>
  );
}

type Renderer = "webgl2" | "webgl1" | "css";
const MODE_LABEL: Record<ShaderMode, string> = {
  running: "Running",
  paused: "Paused",
  static: "Still (reduced motion)",
  fallback: "CSS still",
};

/* The grain gradient, on each renderer it can fall back to. */
export function ShaderDemo() {
  const [renderer, setRenderer] = useState<Renderer>("webgl2");
  const [pointer, setPointer] = useState(true);
  const [theme, setTheme] = useState<Theme>("system");
  const [mode, setMode] = useState<ShaderMode>("paused");
  return (
    <DemoFrame
      height={0}
      fill
      caption="Move your pointer over it. Switch the renderer to see what an older browser, or none at all, gets."
      controls={
        <Controls>
          <Segmented
            label="Renderer"
            value={renderer}
            onChange={setRenderer}
            options={[
              { value: "webgl2", label: "WebGL2" },
              { value: "webgl1", label: "WebGL1" },
              { value: "css", label: "CSS" },
            ]}
          />
          <Segmented label="Theme" value={theme} onChange={setTheme} options={[...THEMES]} />
          <Toggle label="Follow pointer" checked={pointer} onChange={setPointer} />
        </Controls>
      }
    >
      <div data-theme={themeAttr(theme)} className="w-full">
        <Shader
          key={renderer}
          fragment={GRAIN_GRADIENT}
          colors={GRAIN_GRADIENT_DEFAULTS.colors}
          uniforms={GRAIN_GRADIENT_DEFAULTS.uniforms}
          pointer={pointer}
          webgl1={renderer === "webgl1"}
          disabled={renderer === "css"}
          startTime={24}
          onModeChange={setMode}
          label="A slow grain gradient in the page's own colours"
          className="h-64 w-full rounded-nested shadow-hairline corner-squircle"
        >
          <span className="absolute bottom-3 left-3 rounded-pill bg-bg-a3 px-2.5 py-1 text-2xs text-fg-3 backdrop-blur-sm">
            <span aria-live="polite">{MODE_LABEL[mode]}</span>
          </span>
        </Shader>
      </div>
    </DemoFrame>
  );
}
