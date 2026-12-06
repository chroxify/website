import { motion } from "motion/react";
import { useId, useState } from "react";
import { ByPointer, DemoFrame } from "@/components/article";
import { TWEEN } from "@/lib/motion";

/* An empty field shows its name where the text will go. On focus the
   name lifts above the field and an example fades in where it was; once
   there is text the name stays up and the example stays away. */
export function DynamicInputLabel() {
  const id = useId();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const lifted = focused || value !== "";
  const hint = focused && value === "";

  return (
    <div className="relative h-8 w-60 text-sm">
      <input
        id={id}
        type="email"
        autoComplete="off"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="size-full rounded-pill bg-bg-1 px-3.5 text-fg-4 shadow-hairline outline-none transition-shadow duration-(--duration-state) focus-visible:shadow-[inset_0_0_0_1px_var(--primary-3)]"
      />
      <motion.label
        htmlFor={id}
        className="pointer-events-none absolute top-0 left-0 flex h-8 items-center px-3.5"
        initial={false}
        animate={lifted ? { x: -12, y: -30, color: "var(--fg-3)" } : { x: 0, y: 0, color: "var(--fg-2)" }}
        transition={TWEEN.move}
      >
        Email
      </motion.label>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 flex h-8 items-center px-3.5 text-fg-2"
        initial={false}
        animate={{ opacity: hint ? 1 : 0 }}
        transition={hint ? { duration: 0.2, delay: 0.05 } : { duration: value ? 0.05 : 0.15 }}
      >
        you@example.com
      </motion.span>
    </div>
  );
}

export function DynamicInputLabelDemo() {
  return (
    <DemoFrame caption={<ByPointer mouse="Click into the field." touch="Tap into the field." />}>
      <DynamicInputLabel />
    </DemoFrame>
  );
}
