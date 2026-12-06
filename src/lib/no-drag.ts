/* Nothing on the site is meant to be dragged: picking up a link or an
   image by accident leaves a ghost of it under the pointer. CSS
   (`-webkit-user-drag` in global.css) stops it in WebKit and Blink; this
   stops it in every browser, for links and images, while text selection
   (a drag on plain text) keeps working. */
export function isDraggable(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  return (target as Element).closest("a, img") !== null;
}

export function preventLinkDrag(root: Pick<Document, "addEventListener">): void {
  root.addEventListener("dragstart", (event) => {
    if (isDraggable(event.target)) event.preventDefault();
  });
}
