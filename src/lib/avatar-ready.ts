import avatarUrl from "@/assets/me/avatar.webp";

/* My photo, fetched and decoded once for the whole visit. Every page
   mounts its own <img> of it (the home page's, the header's), and a page
   transition takes its picture of the new page the moment it renders: an
   image still decoding then shows as a blank square that pops in a beat
   later. Waiting for this (capped, so a slow network never stalls a
   navigation) keeps the photo on screen through every change of page. */
let ready: Promise<void> | undefined;
/* Held for the whole visit: an image nothing points at may be collected,
   and its decoded pixels with it, so the next page would decode it again. */
let held: HTMLImageElement | undefined;
export function avatarReady(): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  if (!ready) {
    held = new Image();
    held.src = avatarUrl;
    ready = held.decode().catch(() => undefined);
  }
  return ready;
}

export function within(promise: Promise<void>, ms: number): Promise<void> {
  return Promise.race([promise, new Promise<void>((resolve) => setTimeout(resolve, ms))]);
}
