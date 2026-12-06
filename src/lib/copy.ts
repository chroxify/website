import { useEffect, useRef, useState } from "react";

export type CopyResult = "copied" | "failed";

type Clipboard = { writeText(text: string): Promise<void> };

/* Puts text on the clipboard and says whether it got there. No clipboard
   (an insecure page, an old browser) or a refusal both count as failed,
   so the caller can fall back. */
export async function copyText(text: string, clipboard: Clipboard | undefined): Promise<CopyResult> {
  if (!clipboard) return "failed";
  try {
    await clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

/* Copy with a result that shows for `ms`, then clears. A second copy
   restarts the timer. */
export function useCopy(ms = 1600) {
  const [result, setResult] = useState<CopyResult | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(text: string): Promise<CopyResult> {
    const next = await copyText(text, navigator.clipboard);
    setResult(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setResult(null), ms);
    return next;
  }

  return { result, copy };
}
