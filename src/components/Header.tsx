"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { hasEvents, hasShowcase, nav, show, site } from "@/content/site";
import { Mark, Wordmark } from "./Mark";

// Always four links: planned pages take over from the everyday ones once they are public.
const primary = [
  "/about",
  show.initiatives ? "/initiatives" : "/community",
  hasEvents ? "/events" : "/team",
  hasShowcase ? "/showcase" : "/contact",
];

export function Header() {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  const [hidden, setHidden] = useState(false);

  // Out of the way while reading down, back as soon as you scroll up.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 6) return;
      setHidden(y > last && y > 120);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toggle = (next: boolean) => {
    setOpen(next);
    if (next) menu.current?.showModal();
    else menu.current?.close();
    window.dispatchEvent(new CustomEvent("menu:open", { detail: next }));
  };

  useEffect(() => toggle(false), [path]);

  return (
    <>
      {/* Difference blending keeps the bar legible over white, black and the 3D alike. */}
      <header data-hidden={hidden} className="header fixed inset-x-0 top-0 z-50 text-white mix-blend-difference">
        <div className="flex items-center justify-between px-[var(--gutter)] py-5">
          <Link href="/" className="flex items-center gap-3" aria-label="DSCS home">
            <Mark className="h-10 w-auto" />
            <Wordmark className="h-[0.95rem] w-auto" />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-8 text-[0.95rem]">
            {nav
              .filter((item) => primary.includes(item.href))
              .map((item) => (
                <Link key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined} className="nav-link hidden lg:block">
                  {item.label}
                </Link>
              ))}
            <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => toggle(true)} className="nav-link py-2 font-medium">
              Menu
            </button>
          </nav>
        </div>
      </header>

      <dialog ref={menu} aria-label="Site menu" onClose={() => open && toggle(false)} className="menu" data-lenis-prevent>
        <div className="flex min-h-full flex-col px-[var(--gutter)] py-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-3">
              <Mark className="h-10 w-auto" />
              <Wordmark className="h-[0.95rem] w-auto" />
            </span>
            <button type="button" onClick={() => toggle(false)} className="nav-link py-2 font-medium">
              Close
            </button>
          </div>
          <ul className="my-auto py-8">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => path === item.href && toggle(false)}
                  aria-current={path === item.href ? "page" : undefined}
                  className="menu-item group grid items-baseline gap-x-8 py-[0.35em] lg:grid-cols-[minmax(0,1.4fr)_1fr]"
                >
                  <span className="display text-[clamp(1.6rem,min(4.6vw,6.6vh),4rem)] leading-none">{item.label}</span>
                  <span className="menu-note hidden lg:block">{item.note}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-sm text-silver">
            {site.fullName}, {site.campus}
          </p>
        </div>
      </dialog>
    </>
  );
}
