"use client";

/**
 * A script that runs once, while the page's HTML is being read. If React ever has
 * to draw it again in the browser it becomes inert text, which avoids an error.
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
