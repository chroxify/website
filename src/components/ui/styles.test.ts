import { describe, expect, test } from "bun:test";
import { buttonClass } from "./button";
import { cardClass, cardHover } from "./card";
import { chipClass } from "./chip";

const classes = (value: string) => value.split(/\s+/);

describe("buttonClass", () => {
  test("is a primary medium pill by default, and says it is clickable", () => {
    const list = classes(buttonClass());
    expect(list).toContain("rounded-pill");
    expect(list).toContain("cursor-pointer");
    expect(list).toContain("before:bg-primary-4");
    expect(list).toContain("h-8");
  });

  test("draws each variant and size from its own classes, plus the caller's", () => {
    const list = classes(buttonClass({ variant: "ghost", size: "sm", className: "w-full" }));
    expect(list).toContain("hovered:before:bg-bg-a2");
    expect(list).toContain("h-6");
    expect(list).toContain("w-full");
    expect(list).not.toContain("before:bg-primary-4");
    expect(list).not.toContain("h-8");
  });

  test("every variant presses its background only, never the label, and shows disabled the same way", () => {
    for (const variant of ["primary", "secondary", "ghost", "list"] as const) {
      const list = classes(buttonClass({ variant }));
      expect(list).toContain("pressed:before:inset-x-(--press-inset-x)");
      expect(list).toContain("pressed:before:inset-y-(--press-inset-y)");
      expect(list.some((name) => name.includes("scale"))).toBe(false);
      expect(list).toContain("disabled:text-fg-1");
    }
  });

  test("a list button draws no fill of its own, so only the list's shared surface moves and presses", () => {
    const list = classes(buttonClass({ variant: "list", size: "icon" }));
    const enabled = list.filter((name) => !name.includes("disabled:"));
    expect(enabled.some((name) => /before:bg-|before:shadow-/.test(name))).toBe(false);
    expect(list).toContain("data-highlighted:text-fg-4");
    expect(list).toContain("size-7");
    expect(list).toContain("rounded-pill");
  });

  test("a secondary button has no edge until hovered, and hovers like a linked card", () => {
    const list = classes(buttonClass({ variant: "secondary" }));
    expect(list).toContain("before:shadow-[inset_0_0_0_1px_transparent]");
    expect(list).toContain("hovered:before:shadow-hover");
    expect(list).toContain("hovered:before:bg-(--hover-fill)");
    const card = classes(cardHover);
    expect(card).toContain("hovered:shadow-hover");
    expect(card).toContain("hovered:bg-(--hover-fill)");
  });
});

describe("chipClass", () => {
  test("is a quiet pill by default and blue when accented", () => {
    expect(classes(chipClass())).toContain("bg-bg-2");
    expect(classes(chipClass({ tone: "accent" }))).toContain("text-primary-text");
    expect(classes(chipClass())).toContain("rounded-pill");
  });
});

describe("cardClass", () => {
  test("shares the surface radius whatever its variant", () => {
    for (const variant of ["outline", "raised", "muted"] as const) {
      expect(classes(cardClass({ variant }))).toContain("rounded-surface");
    }
  });

  test("pads for content by default, by the surface inset for a frame, or not at all", () => {
    expect(classes(cardClass())).toContain("p-5");
    expect(classes(cardClass({ padding: "inset" }))).toContain("p-(--surface-inset)");
    const bare = classes(cardClass({ padding: "none" }));
    expect(bare).not.toContain("p-5");
    expect(bare).not.toContain("p-(--surface-inset)");
  });
});
