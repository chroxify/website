/* Turns a colour the browser has resolved into the hex a visitor can paste
   anywhere. The tokens are oklch() inside light-dark(), so the browser
   resolves them first and a 1px canvas reads the sRGB pixel back. */

export function rgbaToHex(r: number, g: number, b: number, a = 255): string {
  const byte = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, "0");
  const hex = `#${byte(r)}${byte(g)}${byte(b)}`;
  return a >= 255 ? hex : `${hex}${byte(a)}`;
}

let context: CanvasRenderingContext2D | null | undefined;

/* The hex of whatever colour an element paints as its background, in the
   theme it is shown in. Null when the browser has no 2D canvas. */
export function backgroundHex(element: Element): string | null {
  const color = getComputedStyle(element).backgroundColor;
  if (context === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    context = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!context) return null;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
  return rgbaToHex(r, g, b, a);
}
