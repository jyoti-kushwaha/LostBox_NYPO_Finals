import type { CSSProperties } from "react";

/** Inline style that staggers an entrance animation by list position. */
export function staggerStyle(index: number): CSSProperties & { "--i": number } {
  return { "--i": Math.min(index, 12) };
}
