import type { MDXComponents } from "mdx/types";
import { isValidElement, type ReactNode } from "react";
import { CodeBlock } from "@/components/CodeBlock";
import { headingId } from "@/lib/headings";

const textOf = (node: ReactNode): string =>
  Array.isArray(node) ? node.map(textOf).join("") : isValidElement<{ children?: ReactNode }>(node) ? textOf(node.props.children) : typeof node === "string" || typeof node === "number" ? String(node) : "";

/** What Markdown turns into in the write-ups. */
const components: MDXComponents = {
  h2: ({ children }) => <h2 id={headingId(textOf(children))}>{children}</h2>,
  pre: CodeBlock,
  a: ({ href = "", children }) => (
    <a href={href} className="link" {...(/^https?:/.test(href) ? { target: "_blank", rel: "noopener" } : {})}>
      {children}
    </a>
  ),
  // The size of a screenshot is not known in advance.
  img: ({ src, alt = "" }) => <img src={src} alt={alt} loading="lazy" />,
  /** A flag that stays covered until it is asked for: <Flag is="THM{...}" /> */
  Flag: ({ is }: { is: string }) => (
    <details className="writeup-flag">
      <summary>Show the flag</summary>
      <code>{is}</code>
    </details>
  ),
};

export const useMDXComponents = () => components;
