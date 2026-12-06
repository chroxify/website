/* Turns a file name from home.ts into the URL Vite built for it. The glob
   is read at build time, so a file added under these folders is picked up
   without touching this module. */
const marks = import.meta.glob<string>("../assets/marks/*", { eager: true, query: "?url", import: "default" });
const previews = import.meta.glob<string>("../assets/previews/*", { eager: true, query: "?url", import: "default" });
const projectShots = import.meta.glob<string>("../assets/projects/*", { eager: true, query: "?url", import: "default" });
const crafts = import.meta.glob<string>("../assets/crafts/*", { eager: true, query: "?url", import: "default" });

export function markUrl(file: string): string | undefined {
  return marks[`../assets/marks/${file}`];
}

export function craftUrl(file: string): string | undefined {
  return crafts[`../assets/crafts/${file}`];
}

export function previewUrl(file: string): string | undefined {
  return previews[`../assets/previews/${file}`];
}

export function projectShotUrl(file: string): string | undefined {
  return projectShots[`../assets/projects/${file}`];
}
