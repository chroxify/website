/* The Slow motion egg's modifier (pointer-preview-shader.tsx): held, the
   next dissolve between two stills plays many times slower. On a keyboard
   it is Shift; on a touch screen, a second finger resting on the glass
   while a still peeks (pointer-preview.tsx). Kept here, outside the
   shader's own chunk, so the peek can set it without loading WebGL. */

let shift = false;
let finger = false;

export function slowHeld(): boolean {
  return shift || finger;
}

export function holdShift(on: boolean) {
  shift = on;
}

export function holdSlowFinger(on: boolean) {
  finger = on;
}

if (typeof window !== "undefined") {
  const note = (event: KeyboardEvent) => holdShift(event.shiftKey);
  window.addEventListener("keydown", note);
  window.addEventListener("keyup", note);
  window.addEventListener("blur", () => holdShift(false));
}
