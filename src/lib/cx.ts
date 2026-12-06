/* Joins class names, skipping the falsy ones, so a primitive can add a
   class only when a prop asks for it. No merging: a primitive's own classes
   and the caller's never set the same property. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
