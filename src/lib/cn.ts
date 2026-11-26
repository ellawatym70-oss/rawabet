import { clsx, type ClassValue } from "clsx";

/**
 * Merges conditional CSS class names cleanly for Tailwind and semantic token classes.
 */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
