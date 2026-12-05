"use client";

/**
 * Runs a script during the first HTML parse without React's dev warning about rendering
 * <script> tags (pattern from the Next.js "Preventing flash before hydration" guide).
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
