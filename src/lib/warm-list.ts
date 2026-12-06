/* Which pictures to warm after load: the hover-only stills join only
   where the pointer can hover, so a phone never fetches them. */
export function warmList(canHover: boolean, always: readonly string[], onHover: readonly string[]): string[] {
  return canHover ? [...always, ...onHover] : [...always];
}
