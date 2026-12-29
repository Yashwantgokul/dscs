import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["three"],
  poweredByHeader: false,
};

// Write-ups are Markdown files in src/content/writeups.
export default createMDX()(config);
