/**
 * Tiny className combiner — joins truthy class strings with a space.
 * Avoids pulling in clsx/classnames (not in the locked stack). Later classes
 * win only by source order; we keep component class lists conflict-free.
 */
export type ClassValue = string | false | null | undefined;

export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}
