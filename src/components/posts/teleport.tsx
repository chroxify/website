import { type ReactNode, useEffect, useRef, useState } from "react";
import { Controls, DemoFrame } from "@/components/article";
import { Button } from "@/components/ui";
import { firstSceneOf, stepProgress, TELEPORT_SCENES, TELEPORT_STEPS, type TeleportScene } from "@/lib/case-studies";
import { cx } from "@/lib/cx";
import { SuperwallMark, SuperwallWordmark } from "./superwall-wordmark";

/* The Teleport case study's walkthrough: an iPhone 17 playing one purchase
   from Superwall's own Teleport example, from the app's paywall to Safari,
   through Apple Pay and back into the app unlocked. The beats and their
   timing are in lib/case-studies.ts, tested on their own; this draws them.

   The phone is drawn at its real size in points (402 by 874) and scaled
   down as a whole, so every measurement below is the device's own. Safari
   and the status bar are measured off an iOS 27 simulator; the waiting
   screen and "You're all set" copy Superwall's TeleportScreen (its words,
   sizes and 240ms entrance); the Apple Pay sheet is drawn from the real
   one, captured on the same simulator. It plays only while on screen, starts paused under reduced
   motion (where screens swap without sliding), and any step can be
   picked. Everything is laid out from the start, so nothing changes height. */
export function TeleportDemo() {
  const [index, setIndex] = useState(0);
  /* Bumped on every scene entry, so entering the same scene restarts it. */
  const [epoch, setEpoch] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const current = useRef(0);
  const elapsed = useRef(0);
  const runStart = useRef<number | null>(null);
  current.current = index;
  const running = playing && inView;
  const scene = TELEPORT_SCENES[index]!;

  const enter = (next: number) => {
    runStart.current = null;
    elapsed.current = 0;
    setIndex(next);
    setEpoch((value) => value + 1);
  };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  /* On to the next scene when this one's time is up; pausing keeps what
     is left of it. */
  useEffect(() => {
    if (!running) return;
    runStart.current = performance.now();
    const timer = window.setTimeout(
      () => enter((current.current + 1) % TELEPORT_SCENES.length),
      Math.max(0, TELEPORT_SCENES[current.current]!.ms - elapsed.current),
    );
    return () => {
      window.clearTimeout(timer);
      if (runStart.current !== null) {
        elapsed.current += performance.now() - runStart.current;
        runStart.current = null;
      }
    };
  }, [epoch, running]);

  /* The step bars, drawn straight to the DOM each frame. */
  useEffect(() => {
    let frame = 0;
    const paint = () => {
      const at = current.current;
      const live = runStart.current === null ? 0 : performance.now() - runStart.current;
      const progress = stepProgress(at, elapsed.current + live);
      const step = TELEPORT_SCENES[at]!.step;
      bars.current.forEach((bar, k) => {
        if (bar) bar.style.scale = `${k < step ? 1 : k === step ? progress : 0} 1`;
      });
      if (running) frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [epoch, running]);

  return (
    <DemoFrame
      fill
      height={0}
      caption="One teleported purchase from Superwall's Teleport example, on an iPhone 17. The app's waiting screen is up before it leaves, and stays up the whole time the shopper is in Safari."
      controls={
        <Controls>
          <Button variant="secondary" size="sm" onClick={() => setPlaying((value) => !value)}>
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setPlaying(true);
              enter(0);
            }}
          >
            Restart
          </Button>
          <span className="ml-auto font-mono text-2xs text-fg-2 tabular-nums">
            {scene.step + 1} / {TELEPORT_STEPS.length}
          </span>
        </Controls>
      }
    >
      <div ref={root} className="grid items-center gap-8 px-5 py-8 sm:grid-cols-[17.5rem_minmax(0,1fr)] sm:px-8">
        <Phone scene={scene} />
        <ol aria-label="Steps" className="flex flex-col">
          {TELEPORT_STEPS.map((step, k) => {
            const on = k === scene.step;
            return (
              <li key={step.label}>
                <button
                  type="button"
                  aria-current={on ? "step" : undefined}
                  onClick={() => enter(firstSceneOf(k))}
                  className="flex w-full flex-col gap-1.5 border-b border-(--hairline) py-3 text-left last:border-0"
                >
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className={cx("transition-colors duration-(--duration-state)", on ? "text-fg-4" : "text-fg-2")}>
                      <span className="mr-2 font-mono text-2xs text-fg-2 tabular-nums">0{k + 1}</span>
                      {step.label}
                    </span>
                    {step.event ? <span className="font-mono text-2xs text-fg-2">{step.event}</span> : null}
                  </span>
                  <span aria-hidden className="block h-0.5 w-full overflow-hidden rounded-full bg-bg-3">
                    <span
                      ref={(node) => {
                        bars.current[k] = node;
                      }}
                      className="block h-full w-full origin-left bg-fg-4"
                      style={{ scale: "0 1" }}
                    />
                  </span>
                  <span className={cx("text-xs text-pretty transition-colors duration-(--duration-state)", on ? "text-fg-3" : "text-fg-2")}>
                    {step.caption}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </DemoFrame>
  );
}

/* ── The phone ─────────────────────────────────────────────────────── */

/* iPhone 17, in points. The bezel adds 10 a side; the whole device is
   drawn at 422 by 894 and scaled to the 280px the column gives it. */
const SCREEN_W = 402;
const SCREEN_H = 874;
const BEZEL = 10;
const DEVICE_W = SCREEN_W + 2 * BEZEL;
const DEVICE_H = SCREEN_H + 2 * BEZEL;
const PHONE_PX = 280;
const SCALE = PHONE_PX / DEVICE_W;
/* Where iOS puts the safe areas on this phone, and Safari's web view. */
const SAFE_TOP = 62;
const SAFE_BOTTOM = 34;
const TOOLBAR_TOP = 776;
/* How far a page's own footer sits above the bottom, clear of the toolbar. */
const TOOLBAR_CLEAR = SCREEN_H - TOOLBAR_TOP;

const IOS_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", "Helvetica Neue", system-ui, sans-serif';
const IOS_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const SW_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

/* The Teleport example's own palette: cream paper, ink, one teal. */
const PAPER = "#fdfef6";
const INK = "#0c0b0a";
const TEAL = "#46d7d4";
const BORDER = "rgba(12, 11, 10, 0.1)";
const MUTED = "rgba(12, 11, 10, 0.7)";
const FAINT = "rgba(12, 11, 10, 0.55)";

function Phone({ scene }: { scene: TeleportScene }) {
  const inSafari = scene.place === "browser";
  const paywallUp = scene.app !== "home";
  return (
    <div aria-hidden className="relative mx-auto" style={{ width: PHONE_PX, height: DEVICE_H * SCALE }}>
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: DEVICE_W, height: DEVICE_H, scale: String(SCALE), fontFamily: IOS_FONT, WebkitFontSmoothing: "antialiased" }}
      >
        {/* The side buttons, then the body. */}
        <span className="absolute rounded-l-[2px] bg-[#2a2a2c]" style={{ left: -3, top: 214, width: 3, height: 34 }} />
        <span className="absolute rounded-l-[2px] bg-[#2a2a2c]" style={{ left: -3, top: 276, width: 3, height: 64 }} />
        <span className="absolute rounded-l-[2px] bg-[#2a2a2c]" style={{ left: -3, top: 354, width: 3, height: 64 }} />
        <span className="absolute rounded-r-[2px] bg-[#2a2a2c]" style={{ right: -3, top: 300, width: 3, height: 100 }} />
        <div
          className="absolute inset-0 bg-[#0b0b0c]"
          style={{ borderRadius: 65, boxShadow: "inset 0 0 0 2px #3a3a3c, inset 0 0 0 5px #0b0b0c, 0 30px 60px -20px rgba(0,0,0,0.35)" }}
        />
        <div
          className="absolute overflow-hidden"
          style={{ left: BEZEL, top: BEZEL, width: SCREEN_W, height: SCREEN_H, borderRadius: 55, background: PAPER, isolation: "isolate" }}
        >
          {/* The app, pushed aside while Safari is in front. */}
          <Layer x={inSafari ? -0.3 : 0} dim={inSafari}>
            <AppHome />
            <div
              className="absolute inset-0 motion-reduce:transition-none"
              style={{ translate: paywallUp ? "0 0" : "0 100%", transition: `translate 520ms ${IOS_EASE}` }}
            >
              <Paywall scene={scene} />
              <Waiting on={scene.app === "waiting"} />
            </div>
            <StatusBar tone={scene.app === "waiting" ? "light" : "dark"} />
          </Layer>

          {/* Safari, sliding in from the right the way iOS opens a link
              from an app, and back out when the shopper returns. */}
          <Layer x={inSafari ? 0 : 1}>
            <Safari scene={scene} />
          </Layer>

          {/* The Dynamic Island and the home indicator sit above everything. */}
          <span className="absolute z-30 rounded-full" style={{ left: (SCREEN_W - 126) / 2, top: 11, width: 126, height: 37, background: "#000" }} />
          <span
            className="absolute z-30 rounded-full transition-colors duration-300"
            style={{ left: (SCREEN_W - 140) / 2, bottom: 8, width: 140, height: 5, background: scene.app === "waiting" && !inSafari ? "#fff" : "#000" }}
          />
        </div>
      </div>
    </div>
  );
}

/* An app on the screen, at an offset in screen widths. */
function Layer({ x, dim = false, children }: { x: number; dim?: boolean; children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden motion-reduce:transition-none"
      style={{
        translate: `${x * 100}% 0`,
        transition: `translate 560ms ${IOS_EASE}, filter 560ms ${IOS_EASE}`,
        filter: dim ? "brightness(0.82)" : "none",
        background: PAPER,
      }}
    >
      {children}
    </div>
  );
}

/* ── iOS ───────────────────────────────────────────────────────────── */

/* The status bar, centred on y 32 like the simulator's: the time left of
   the island, or Safari's way back to the app that opened it. */
function StatusBar({ tone, back }: { tone: "dark" | "light"; back?: string }) {
  const color = tone === "dark" ? "#000" : "#fff";
  return (
    <div className="absolute inset-x-0 top-0 z-20 transition-colors duration-300" style={{ height: SAFE_TOP, color }}>
      <span className="absolute flex items-center" style={{ left: 0, width: 146, top: 21, height: 22, justifyContent: "center" }}>
        {back ? (
          <span className="flex items-center gap-[3px]" style={{ fontSize: 13, fontWeight: 600, letterSpacing: -0.1 }}>
            <svg viewBox="0 0 8 10" width={7} height={9} fill="currentColor">
              <path d="M0.6 5.86a1 1 0 0 1 0-1.72L6.5 0.6A1 1 0 0 1 8 1.46v7.08a1 1 0 0 1-1.5.86Z" />
            </svg>
            {back}
          </span>
        ) : (
          <span style={{ fontSize: 17, fontWeight: 600, letterSpacing: -0.4 }}>9:41</span>
        )}
      </span>
      <span className="absolute flex items-center gap-[6px]" style={{ right: 36, top: 25 }}>
        <svg viewBox="0 0 18 12" width={18} height={12} fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg viewBox="0 0 16 12" width={16} height={12} fill="currentColor">
          <path d="M8 2.4c2.2 0 4.2.84 5.7 2.22a.5.5 0 0 0 .7-.02l1.04-1.06a.5.5 0 0 0-.01-.72A10.4 10.4 0 0 0 8 0C5.27 0 2.78 1.05.57 2.82a.5.5 0 0 0-.01.72L1.6 4.6a.5.5 0 0 0 .7.02A8.3 8.3 0 0 1 8 2.4Zm0 3.9c1.17 0 2.24.43 3.06 1.15a.5.5 0 0 0 .69-.02l1.06-1.07a.5.5 0 0 0-.02-.73A6.6 6.6 0 0 0 8 3.9a6.6 6.6 0 0 0-4.79 1.73.5.5 0 0 0-.02.73l1.06 1.07a.5.5 0 0 0 .69.02A4.6 4.6 0 0 1 8 6.3Zm2.18 2.55a.5.5 0 0 0-.03-.74A3.2 3.2 0 0 0 8 7.4c-.82 0-1.57.27-2.15.71a.5.5 0 0 0-.03.74l1.82 1.84a.5.5 0 0 0 .72 0Z" />
        </svg>
        <span className="relative flex items-center">
          <span className="block rounded-[4px] p-[1.5px]" style={{ width: 25, height: 12, boxShadow: `inset 0 0 0 1px ${tone === "dark" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.45)"}` }}>
            <span className="block h-full rounded-[2.5px] bg-current" style={{ width: "100%" }} />
          </span>
          <span className="ml-[1px] block rounded-r-full bg-current opacity-40" style={{ width: 1.5, height: 4 }} />
        </span>
      </span>
    </div>
  );
}

/* A finger on the button about to be tapped, the way a screen recording
   with touches shows it. */
function Touch({ on }: { on: boolean }) {
  return on ? (
    <span
      className="teleport-touch pointer-events-none absolute top-1/2 left-1/2 z-10 rounded-full"
      style={{ width: 46, height: 46, background: "rgba(120, 120, 128, 0.42)", boxShadow: "0 0 0 1px rgba(255,255,255,0.5)" }}
    />
  ) : null;
}

/* ── The app ───────────────────────────────────────────────────────── */

/* What the app shows once the paywall has closed: the purchase landed,
   and Pro is unlocked. */
function AppHome() {
  return (
    <div className="absolute inset-0 flex flex-col" style={{ background: PAPER, color: INK, padding: `${SAFE_TOP + 20}px 20px ${SAFE_BOTTOM + 20}px` }}>
      <div className="flex flex-1 flex-col items-center justify-center text-center" style={{ gap: 14 }}>
        <span className="relative grid place-items-center rounded-full" style={{ width: 64, height: 64, background: "rgba(70, 215, 212, 0.16)", color: "#0f8f8c" }}>
          <svg viewBox="0 0 24 24" width={30} height={30} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5 10 17.5 19 7.5" />
          </svg>
        </span>
        <span style={{ fontSize: 28, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Purchase complete</span>
        <span style={{ fontSize: 15, lineHeight: 1.45, color: MUTED, maxWidth: 260 }}>Readfast Pro is unlocked on this phone. Your plan renews monthly.</span>
      </div>
      <Primary touch={false}>Start reading</Primary>
    </div>
  );
}

const FEATURES = [
  ["Unlimited books", "Every title in the library, offline too."],
  ["Focus sessions", "Timed reading with distractions held back."],
  ["Notes that sync", "Highlights on every device you read on."],
] as const;

const PLANS = [
  { name: "Monthly", price: "$9.99", per: "per month" },
  { name: "Yearly", price: "$59.99", per: "$5.00 a month", badge: "Save 50%" },
] as const;

/* The paywall in the app: a simple panel with what Pro gives you, then
   the plans. Tapping a plan is what starts the teleport. Its pages slide
   with the example's "shift" transition. */
function Paywall({ scene }: { scene: TeleportScene }) {
  const onPlans = scene.app !== "start";
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: PAPER, color: INK }}>
      <Page shown={!onPlans} from={-1}>
        <div className="flex h-full flex-col" style={{ padding: `${SAFE_TOP + 36}px 20px ${SAFE_BOTTOM + 45}px` }}>
          <span className="grid place-items-center rounded-[14px]" style={{ width: 56, height: 56, background: INK, color: TEAL }}>
            <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5.5A1.5 1.5 0 0 1 4 16.5Z" />
              <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h4.5a1.5 1.5 0 0 0 1.5-1.5Z" />
            </svg>
          </span>
          <div style={{ marginTop: 24 }}>
            <Lede title="Read more, faster" body="Readfast Pro, for people who want to finish the books they start." />
          </div>
          <div className="flex flex-col" style={{ marginTop: 28, gap: 18 }}>
            {FEATURES.map(([title, body]) => (
              <span key={title} className="flex items-start" style={{ gap: 12 }}>
                <span className="mt-[2px] grid shrink-0 place-items-center rounded-full" style={{ width: 22, height: 22, background: "rgba(70, 215, 212, 0.2)", color: "#0f8f8c" }}>
                  <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5 10 17.5 19 7.5" />
                  </svg>
                </span>
                <span className="flex flex-col" style={{ gap: 2 }}>
                  <span style={{ fontSize: 15, fontWeight: 500 }}>{title}</span>
                  <span style={{ fontSize: 13, color: FAINT }}>{body}</span>
                </span>
              </span>
            ))}
          </div>
          <div className="mt-auto" style={{ padding: "20px 0 16px" }}>
            <Primary touch={scene.tap === "start"}>See plans</Primary>
          </div>
        </div>
      </Page>
      <Page shown={onPlans} from={1}>
        <div className="flex h-full flex-col" style={{ padding: `${SAFE_TOP + 20}px 20px ${SAFE_BOTTOM + 45}px`, gap: 24 }}>
          <span style={{ fontSize: 13, color: FAINT, padding: "8px 0" }}>Back</span>
          <Lede title="Choose your plan" body="You'll finish in your browser and come straight back. Cancel any time." />
          <div className="flex flex-col" style={{ gap: 8 }}>
            {PLANS.map((plan, k) => {
              const picked = k === 0 && (scene.tap === "plan" || scene.app === "waiting");
              return (
                <span
                  key={plan.name}
                  className="relative flex items-center justify-between"
                  style={{
                    padding: "14px 15px",
                    borderRadius: 3,
                    border: `1px solid ${picked ? TEAL : BORDER}`,
                    boxShadow: picked ? `inset 0 0 0 1px ${TEAL}` : "none",
                    scale: k === 0 && scene.tap === "plan" ? "0.97" : "1",
                    transition: `scale 200ms ${SW_EASE}, box-shadow 200ms ${SW_EASE}`,
                  }}
                >
                  <span className="flex flex-col" style={{ gap: 2 }}>
                    <span className="flex items-center" style={{ gap: 8, fontSize: 15, fontWeight: 500 }}>
                      {plan.name}
                      {"badge" in plan ? (
                        <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 6px", borderRadius: 3, background: TEAL }}>{plan.badge}</span>
                      ) : null}
                    </span>
                    <span style={{ fontSize: 13, color: FAINT }}>{plan.per}</span>
                  </span>
                  <span style={{ fontSize: 17, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{plan.price}</span>
                  {k === 0 ? <Touch on={scene.tap === "plan"} /> : null}
                </span>
              );
            })}
          </div>
          <span className="mt-auto text-center" style={{ fontSize: 12, color: FAINT, paddingBottom: 16 }}>
            Restore purchases · Terms · Privacy
          </span>
        </div>
      </Page>
      <BuiltWith />
    </div>
  );
}

function Page({ shown, from, children }: { shown: boolean; from: 1 | -1; children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 motion-reduce:transition-none"
      style={{
        opacity: shown ? 1 : 0,
        translate: shown ? "0 0" : `${from * 28}px 0`,
        transition: `opacity 320ms ${SW_EASE}, translate 420ms ${SW_EASE}`,
      }}
    >
      {children}
    </div>
  );
}

function Lede({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col" style={{ gap: 10 }}>
      <span style={{ fontSize: 32, fontWeight: 500, lineHeight: 1.1, letterSpacing: "-0.03em", textWrap: "balance" }}>{title}</span>
      <span style={{ fontSize: 15, lineHeight: 1.5, letterSpacing: "-0.01em", color: MUTED }}>{body}</span>
    </div>
  );
}

function Primary({ touch, children }: { touch: boolean; children: ReactNode }) {
  return (
    <span
      className="relative flex items-center justify-center"
      style={{
        minHeight: 52,
        background: TEAL,
        borderRadius: 3,
        fontSize: 16,
        fontWeight: 500,
        color: INK,
        scale: touch ? "0.97" : "1",
        transition: `scale 200ms ${SW_EASE}`,
      }}
    >
      {children}
      <Touch on={touch} />
    </span>
  );
}

/* The example's footer: "Built with" and Superwall's wordmark. */
function BuiltWith({ bottom = SAFE_BOTTOM }: { bottom?: number }) {
  return (
    <div
      className="absolute inset-x-0 flex items-center justify-center"
      style={{ bottom, height: 45, gap: 6, borderTop: `1px solid ${BORDER}`, fontSize: 13, color: FAINT, background: PAPER }}
    >
      Built with
      <span style={{ ["--logo-primary" as string]: TEAL, ["--logo-secondary" as string]: INK, display: "flex" }}>
        <SuperwallWordmark className="block h-[13px] w-auto" />
      </span>
    </div>
  );
}

/* The app's waiting screen, Superwall's TeleportScreen over the paywall:
   86% black under a 6px blur, its content rising from 95% over 240ms. */
function Waiting({ on }: { on: boolean }) {
  return (
    <div
      className="absolute inset-0 z-10 flex flex-col items-center justify-center motion-reduce:transition-none"
      style={{
        background: "rgba(0, 0, 0, 0.86)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        color: "#fff",
        padding: `${SAFE_TOP}px 32px ${SAFE_BOTTOM}px`,
        textAlign: "center",
        opacity: on ? 1 : 0,
        transition: `opacity ${on ? 240 : 200}ms ${on ? SW_EASE : "cubic-bezier(0.4, 0, 0.2, 1)"}`,
      }}
    >
      <div
        className="flex w-full flex-col items-center motion-reduce:transition-none"
        style={{ maxWidth: 340, scale: on ? "1" : "0.95", transition: `scale ${on ? 240 : 200}ms ${SW_EASE}` }}
      >
        <Spinner />
        <span style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.25, marginBottom: 6 }}>Finish in your browser</span>
        <span style={{ fontSize: 17, lineHeight: 1.35, color: "rgba(255,255,255,0.78)", textWrap: "balance" }}>
          Complete your purchase there and you'll get access here automatically.
        </span>
        <div className="flex w-full flex-col" style={{ gap: 9, marginTop: 28 }}>
          <ScreenButton kind="primary">Complete in Browser</ScreenButton>
          <ScreenButton kind="tinted">Continue In-App Instead</ScreenButton>
          <ScreenButton kind="secondary">Cancel</ScreenButton>
        </div>
      </div>
    </div>
  );
}

function ScreenButton({ kind, light = false, touch = false, children }: { kind: "primary" | "tinted" | "secondary"; light?: boolean; touch?: boolean; children: ReactNode }) {
  const look = {
    primary: light ? { background: "#111111", color: "#ffffff", fontWeight: 600 } : { background: "#ffffff", color: "#000000", fontWeight: 600 },
    tinted: { background: "rgba(255, 255, 255, 0.14)", color: "#ffffff", fontWeight: 500 },
    secondary: { background: "transparent", color: "rgba(255, 255, 255, 0.78)", fontWeight: 500 },
  }[kind];
  return (
    <span
      className="relative flex items-center justify-center"
      style={{ minHeight: 50, borderRadius: 14, fontSize: 17, scale: touch ? "0.97" : "1", transition: "scale 160ms ease-out", ...look }}
    >
      {children}
      <Touch on={touch} />
    </span>
  );
}

/* The two-ring spinner: a faint track, and an arc that turns on a 1s
   ease inside an orbit that turns on a 2s line. */
function Spinner() {
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="relative block" style={{ width: 32, height: 32, marginBottom: 24 }}>
      <svg viewBox="0 0 32 32" className="absolute inset-0" style={{ opacity: 0.2 }}>
        <circle cx="16" cy="16" r={radius} fill="none" stroke="currentColor" strokeWidth={2.5} />
      </svg>
      <span className="teleport-orbit absolute inset-0">
        <span className="teleport-arc absolute inset-0">
          <svg viewBox="0 0 32 32" className="absolute inset-0">
            <circle
              cx="16"
              cy="16"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray={`${circumference * 0.28} ${circumference}`}
            />
          </svg>
        </span>
      </span>
    </span>
  );
}

/* ── Safari ────────────────────────────────────────────────────────── */

function Safari({ scene }: { scene: TeleportScene }) {
  const loaded = scene.web !== "loading";
  const done = scene.web === "done";
  return (
    <div className="absolute inset-0" style={{ background: done ? "#ffffff" : PAPER, transition: `background 240ms ${SW_EASE}` }}>
      <StatusBar tone="dark" back="Readfast" />
      {/* The web view, between the status bar and the toolbar. */}
      {/* The web view runs to the bottom edge: iOS 27 draws its toolbar as
          glass floating over the page, not a bar the page stops at. */}
      <div className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ top: SAFE_TOP, color: INK }}>
        <div className="absolute inset-0 transition-opacity duration-150" style={{ opacity: loaded ? 1 : 0 }}>
          <PlanPage scene={scene} />
        </div>
        <AllSet on={done} touch={scene.tap === "return"} />
      </div>
      <Toolbar loading={!loaded} />
      <ApplePay scene={scene} />
    </div>
  );
}

/* The teleport route of the example, on the web: the goal picked in the
   app is already set, and the plan they tapped is selected. */
function PlanPage({ scene }: { scene: TeleportScene }) {
  return (
    <div className="flex h-full flex-col" style={{ padding: "28px 20px 0", gap: 24, background: PAPER }}>
      <span style={{ fontSize: 13, color: FAINT, padding: "8px 0", marginTop: -20 }}>Back</span>
      <div className="flex flex-col" style={{ gap: 10 }}>
        <Lede title="Readfast Pro" body="Pay here, then head back to the app. It unlocks on its own." />
        <span style={{ fontSize: 13, color: FAINT }}>Monthly, chosen in the app.</span>
      </div>
      <div className="flex flex-col" style={{ gap: 8 }}>
        {PLANS.map((plan, k) => (
          <span
            key={plan.name}
            className="flex items-center justify-between"
            style={{ padding: "14px 15px", borderRadius: 3, border: `1px solid ${k === 0 ? TEAL : BORDER}`, boxShadow: k === 0 ? `inset 0 0 0 1px ${TEAL}` : "none" }}
          >
            <span className="flex flex-col" style={{ gap: 2 }}>
              <span style={{ fontSize: 15, fontWeight: 500 }}>{plan.name}</span>
              <span style={{ fontSize: 13, color: FAINT }}>{plan.per}</span>
            </span>
            <span style={{ fontSize: 17, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{plan.price}</span>
          </span>
        ))}
      </div>
      <div className="mt-auto" style={{ padding: `20px 0 ${TOOLBAR_CLEAR + 45 + 16}px` }}>
        <Primary touch={scene.tap === "subscribe"}>Subscribe · $9.99</Primary>
      </div>
      <BuiltWith bottom={TOOLBAR_CLEAR} />
    </div>
  );
}

/* "You're all set", TeleportScreen's page surface over the checkout: its
   ring draws, then its check. */
function AllSet({ on, touch }: { on: boolean; touch: boolean }) {
  return (
    <div
      className="absolute inset-0 z-10 flex flex-col items-center justify-center motion-reduce:transition-none"
      style={{
        background: "#ffffff",
        color: "#111111",
        padding: "24px 32px",
        textAlign: "center",
        opacity: on ? 1 : 0,
        transition: `opacity 240ms ${SW_EASE}`,
      }}
    >
      <div className="flex w-full flex-col items-center" style={{ maxWidth: 340, scale: on ? "1" : "0.95", transition: `scale 240ms ${SW_EASE}` }}>
        <span className="relative block" style={{ width: 32, height: 32, marginBottom: 24, color: "#34c759" }}>
          {on ? (
            <svg viewBox="0 0 32 32" className="absolute inset-0 overflow-visible" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <circle className="teleport-ring" cx="16" cy="16" r="14" transform="rotate(-90 16 16)" />
              <path className="teleport-mark" d="M10.5 16.25l3.75 3.75 7.25-7.5" pathLength={1} />
            </svg>
          ) : null}
        </span>
        <span style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.25, marginBottom: 6 }}>You're all set</span>
        <span style={{ fontSize: 17, lineHeight: 1.35, color: "#5f5f5f" }}>Your purchase is complete.</span>
        <div className="flex w-full flex-col" style={{ marginTop: 28 }}>
          <ScreenButton kind="primary" light touch={touch}>
            Return to App
          </ScreenButton>
        </div>
      </div>
      <span className="absolute flex flex-col items-center" style={{ bottom: TOOLBAR_CLEAR + 16, gap: 4, color: "rgba(0,0,0,0.3)", fontSize: 12, lineHeight: "16px" }}>
        <SuperwallMark className="block size-8 text-[rgba(0,0,0,0.2)]" />
        Built with Superwall
      </span>
    </div>
  );
}

/* Safari's compact toolbar, as iOS 27 draws it on this phone, measured off
   the simulator: back, the address pill and tabs, each 48 tall, their foot
   34 above the bottom edge, floating as Liquid Glass over the page. While
   the page loads, a blue line runs along the pill's foot. */
function Toolbar({ loading }: { loading: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10" style={{ top: TOOLBAR_TOP }}>
      {/* The soft scroll-edge wash iOS lays under its floating controls. */}
      <span
        className="absolute inset-0"
        style={{ background: "linear-gradient(to bottom, rgba(253,254,246,0), rgba(253,254,246,0.55) 45%, rgba(253,254,246,0.7))" }}
      />
      <Glass left={33.5} width={48.5} round>
        <svg viewBox="0 0 12 20" width={11} height={19} fill="none" stroke="#c7c7cc" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 2 2 10l8 8" />
        </svg>
      </Glass>
      <Glass left={90} width={222}>
        <svg viewBox="0 0 18 14" width={18} height={14} className="absolute" style={{ left: 16, top: 17.25 }} fill="#000">
          <rect x="0" y="0" width="18" height="2.2" rx="1.1" />
          <rect x="0" y="5.9" width="18" height="2.2" rx="1.1" />
          <rect x="0" y="11.8" width="11" height="2.2" rx="1.1" />
        </svg>
        <span className="absolute inset-y-0 flex items-center justify-center" style={{ left: 44, right: 44, fontSize: 17, fontWeight: 600, letterSpacing: -0.4, color: "#000" }}>
          readfast.app
        </span>
        <svg viewBox="0 0 20 20" width={19} height={19} className="absolute" style={{ right: 15, top: 14.75 }} fill="none" stroke="#000" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M16.5 10.5a6.5 6.5 0 1 1-2.1-5.3" />
          <path d="M15.2 1.8v3.9h-3.9" />
        </svg>
        <span
          className="absolute bottom-0 left-0 h-[2.5px] origin-left bg-[#0088ff]"
          style={{
            width: "100%",
            scale: loading ? "0.72 1" : "1 1",
            opacity: loading ? 1 : 0,
            transition: loading ? `scale 800ms ${SW_EASE}` : "scale 200ms ease-out, opacity 250ms ease-out 200ms",
          }}
        />
      </Glass>
      <Glass left={320} width={48.5} round>
        <svg viewBox="0 0 22 22" width={22} height={22} fill="none" stroke="#000" strokeWidth={2.1} strokeLinejoin="round">
          <rect x="7" y="7" width="13" height="13" rx="3" />
          <path d="M4.5 15.5H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9.5a2 2 0 0 1 2 2v.5" />
        </svg>
      </Glass>
    </div>
  );
}

/* One Liquid Glass control, as the simulator renders it over a light page:
   the page blurred and brightened through it, a lighter top falling to a
   faintly greyer foot, a bright specular rim along the top inside edge, a
   fine grey outline, and a soft shadow that lifts it off the page. */
function Glass({ left, width, round = false, children }: { left: number; width: number; round?: boolean; children: ReactNode }) {
  return (
    <span
      className={cx("absolute overflow-hidden rounded-full", round && "flex items-center justify-center")}
      style={{
        left,
        top: 16.5,
        width,
        height: 48.5,
        background: "linear-gradient(180deg, rgba(255,255,255,0.86) 0%, rgba(250,250,250,0.72) 55%, rgba(242,242,242,0.7) 100%)",
        backdropFilter: "blur(14px) saturate(1.8) brightness(1.04)",
        WebkitBackdropFilter: "blur(14px) saturate(1.8) brightness(1.04)",
        boxShadow: [
          "0 0 0 0.6px rgba(0, 0, 0, 0.14)",
          "inset 0 1.2px 0.6px rgba(255, 255, 255, 1)",
          "inset 0 -1px 1.5px rgba(0, 0, 0, 0.05)",
          "inset 1px 0 1px rgba(255, 255, 255, 0.6)",
          "inset -1px 0 1px rgba(255, 255, 255, 0.6)",
          "0 6px 16px rgba(0, 0, 0, 0.07)",
          "0 1px 3px rgba(0, 0, 0, 0.05)",
        ].join(", "),
      }}
    >
      {children}
    </span>
  );
}

/* ── Apple Pay ─────────────────────────────────────────────────────── */

/* The Apple Pay sheet over the checkout page, drawn from the real sheet as
   iOS 27 shows it on this phone (captured from the simulator with the same
   order): a card floating 8 from the screen's edges, close at its top left,
   the mark, who you pay and how much, the card, the card row, the lines and
   Pay with Passcode. Then it shrinks around the card while it processes,
   and says Done. Every number is the simulator's, in points. */
const PAY_SECONDARY = "rgba(60, 60, 67, 0.6)";
const PAY_SHEET_TOP = 257;

function ApplePay({ scene }: { scene: TeleportScene }) {
  const sheet = scene.sheet;
  const up = sheet !== undefined;
  const compact = sheet === "processing" || sheet === "finishing" || sheet === "done";
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div className="absolute inset-0 transition-opacity duration-300" style={{ background: "#000", opacity: up ? 0.35 : 0 }} />
      <div
        className="absolute overflow-hidden motion-reduce:transition-none"
        style={{
          left: 8,
          right: 8,
          bottom: 8,
          top: compact ? PAY_SHEET_TOP + 200 : PAY_SHEET_TOP,
          borderRadius: 47,
          background: "#f2f2f7",
          color: "#000",
          translate: up ? "0 0" : "0 calc(100% + 16px)",
          transition: `translate ${up ? 500 : 380}ms ${IOS_EASE}, top 460ms ${IOS_EASE}`,
        }}
      >
        {/* Close: a 43pt glass button 15 in from the corner. */}
        <span
          className="absolute flex items-center justify-center rounded-full"
          style={{
            left: 15,
            top: 15,
            width: 43,
            height: 43,
            background: "linear-gradient(180deg, rgba(255,255,255,0.95), rgba(248,248,250,0.9))",
            boxShadow: "0 0 0 0.6px rgba(0,0,0,0.12), inset 0 1px 0.5px #fff, 0 2px 6px rgba(0,0,0,0.06)",
            color: "#000",
          }}
        >
          <svg viewBox="0 0 16 16" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
            <path d="M2.5 2.5l11 11M13.5 2.5l-11 11" />
          </svg>
        </span>
        <span className="absolute inset-x-0 flex justify-center" style={{ top: 26 }}>
          <ApplePayMark />
        </span>

        <div className="absolute inset-x-0 transition-opacity duration-200" style={{ top: 0, opacity: compact ? 0 : 1 }}>
          <span className="absolute inset-x-0 text-center" style={{ top: 83, fontSize: 17, lineHeight: "22px", color: PAY_SECONDARY }}>
            Pay Readfast
          </span>
          <span className="absolute inset-x-0 text-center" style={{ top: 106, fontSize: 34, fontWeight: 700, letterSpacing: 0.4, lineHeight: "41px" }}>
            $9.99
          </span>
          <span className="absolute" style={{ left: 96, top: 163 }}>
            <Card width={194} height={123} />
          </span>
          <span
            className="absolute rounded-full"
            style={{ left: "50%", top: 300, translate: "-50% 0", padding: "3px 13px", background: "rgba(118, 118, 128, 0.12)", color: PAY_SECONDARY, fontSize: 15, lineHeight: "20px", whiteSpace: "nowrap" }}
          >
            Other Cards &amp; Payment Options
          </span>
          <span className="absolute flex items-center" style={{ left: 16, right: 16, top: 347, height: 71, padding: "0 21px 0 21px", gap: 15, borderRadius: 30, background: "#fff" }}>
            <span className="grid shrink-0 place-items-center rounded-full" style={{ width: 37, height: 37, background: "linear-gradient(180deg, #5ed07a, #2fb54f)" }}>
              <svg viewBox="0 0 20 14" width={19} height={13}>
                <rect x="0.5" y="0.5" width="19" height="13" rx="2.5" fill="#fff" />
                <rect x="3" y="7.5" width="4" height="2.2" rx="1" fill="#34c759" />
              </svg>
            </span>
            <span className="flex flex-col" style={{ lineHeight: "21px" }}>
              <span style={{ fontSize: 15, color: PAY_SECONDARY }}>Visa •••• 1234</span>
              <span style={{ fontSize: 17 }}>Pay $9.99</span>
            </span>
          </span>
          <span className="absolute flex items-center justify-between" style={{ left: 31, right: 31, top: 439, fontSize: 16, color: PAY_SECONDARY }}>
            <span>Readfast Monthly</span>
            <span>$9.99 per month</span>
          </span>
          <span className="absolute" style={{ left: 31, right: 31, top: 470, height: 0.5, background: "rgba(60, 60, 67, 0.22)" }} />
          <span className="absolute flex items-center justify-between" style={{ left: 31, right: 31, top: 481, fontSize: 16, fontWeight: 600, color: PAY_SECONDARY }}>
            <span>Total</span>
            <span>$9.99</span>
          </span>
          <span
            className="absolute flex items-center justify-center rounded-full"
            style={{
              left: "50%",
              top: 549,
              width: 194,
              height: 41,
              marginLeft: -97,
              color: "#fff",
              background: "#0a84ff",
              fontSize: 17,
              fontWeight: 500,
              scale: scene.tap === "pay" ? "0.96" : "1",
              transition: "scale 160ms ease-out",
            }}
          >
            Pay with Passcode
            <Touch on={scene.tap === "pay"} />
          </span>
        </div>

        {/* Processing: the sheet folds down around the card. */}
        <div className="absolute inset-x-0 flex flex-col items-center transition-opacity duration-200" style={{ top: 82, opacity: compact ? 1 : 0 }}>
          <Card width={194} height={123} />
          <span className="flex items-center justify-center gap-2" style={{ marginTop: 40, fontSize: 17, height: 24 }}>
            {sheet === "done" ? (
              <>
                <svg viewBox="0 0 20 20" width={22} height={22} fill="none" stroke="#0a84ff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="10" cy="10" r="8.5" />
                  <path d="M6 10.4 8.7 13 14 7.4" />
                </svg>
                Done
              </>
            ) : (
              <>
                <Spokes />
                Processing
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

/* The Apple Pay mark at the sheet's top, 22 tall, as the sheet shows it. */
function ApplePayMark() {
  return (
    <span className="flex items-center" style={{ height: 22, gap: 1 }} aria-label="Apple Pay">
      <svg viewBox="2.5 0 19.5 24" width={18} height={22} fill="#000" aria-hidden>
        <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
      </svg>
      <span style={{ fontSize: 23, fontWeight: 500, letterSpacing: -0.3, lineHeight: "22px" }}>Pay</span>
    </span>
  );
}

function Card({ width, height }: { width: number; height: number }) {
  return (
    <span
      className="relative block"
      style={{ width, height, borderRadius: 9, background: "linear-gradient(120deg, #1b3590 0%, #152a78 45%, #0f1c55 100%)", boxShadow: "0 6px 22px rgba(40, 60, 170, 0.26)" }}
    >
      <span className="absolute" style={{ color: "#fff", left: 12, bottom: 11, fontSize: 17, fontWeight: 600, letterSpacing: 0.4 }}>
        •••• 1234
      </span>
    </span>
  );
}

/* iOS's eight-spoke activity indicator. */
function Spokes() {
  return (
    <svg viewBox="0 0 37 37" width={18} height={18} className="teleport-spokes" style={{ color: "rgba(60, 60, 67, 0.6)" }}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((spoke) => (
        <rect
          key={spoke}
          x="16.5"
          y="2"
          width="4"
          height="10"
          rx="2"
          fill="currentColor"
          transform={`rotate(${spoke * 45} 18.5 18.5)`}
          style={{ animationDelay: `${(spoke * 0.1 - 0.8).toFixed(1)}s` }}
        />
      ))}
    </svg>
  );
}
