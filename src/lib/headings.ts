/** The address of a heading on its page, e.g. "Task 1: Recon" becomes "task-1-recon". */
export const headingId = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");

/** The `## headings` of a Markdown file, skipping code blocks and comments. */
export const headingsOf = (source: string) =>
  [...source.replace(/\r\n/g, "\n").replace(/^```[\s\S]*?^```/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").matchAll(/^## +(.+)$/gm)].map((m) =>
    m[1].replace(/[`*]/g, "").trim(),
  );
