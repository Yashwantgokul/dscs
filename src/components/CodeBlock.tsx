"use client";

import { useRef, useState, type ComponentProps } from "react";

/** A block of code or terminal output in a write-up, with a button to copy it. */
export function CodeBlock(props: ComponentProps<"pre">) {
  const block = useRef<HTMLPreElement>(null);
  const [label, setLabel] = useState("Copy");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(block.current!.innerText.trimEnd());
      setLabel("Copied");
    } catch {
      setLabel("Couldn't copy");
    }
    setTimeout(setLabel, 2000, "Copy");
  };

  return (
    <div className="writeup-code">
      <button type="button" onClick={copy} aria-live="polite">
        {label}
      </button>
      {/* Focusable, so long lines can be scrolled with the keyboard. */}
      <pre ref={block} tabIndex={0} {...props} />
    </div>
  );
}
