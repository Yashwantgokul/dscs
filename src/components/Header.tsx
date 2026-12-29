"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { hasEvents, hasShowcase, nav, show, site } from "@/content/site";
import { Film, FilmToggle } from "./Film";
import { Mark, Wordmark } from "./Mark";

// Always four links: planned pages take over from the everyday ones once they are public.
const primary = [
  "/about",
  show.initiatives ? "/initiatives" : "/community",
  hasEvents ? "/events" : "/team",
  hasShowcase ? "/showcase" : "/contact",
];

/** The film each page shows in the menu, and which part of it to keep in view, from 0 (left) to 100. Home shows the logo. */
const previews: Record<string, [film: string, keep: number]> = {
  "/about": ["typing", 34],
  "/team": ["bump", 37],
  "/initiatives": ["typing", 34],
  "/events": ["cheer", 54],
  "/showcase": ["cheer", 54],
  "/writeups": ["code", 58],
  "/magazine": ["typing", 34],
  "/resources": ["code", 58],
  "/community": ["people", 22],
  "/contact": ["together", 12],
};

/** The same button in the bar and in the menu, so it seems to turn from one into the other. */
function MenuButton({ label, ...rest }: { label: "Menu" | "Close" } & ComponentProps<"button">) {
  return (
    <button type="button" aria-label={label} className="menu-button" {...rest}>
      <span aria-hidden className="menu-words">
        <span>Menu</span>
        <span>Close</span>
      </span>
      <span aria-hidden className="menu-lines" />
    </button>
  );
}

export function Header() {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  /** The page being pointed at in the menu. */
  const [at, setAt] = useState(path);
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
    if (next) setAt(path);
    if (next) {
      menu.current?.showModal();
      // Left alone, some browsers start the keyboard on the film.
      closer.current?.focus();
    } else menu.current?.close();
    window.dispatchEvent(new CustomEvent("menu:open", { detail: next }));
  };

  useEffect(() => toggle(false), [path]);

  const shown = nav.some((item) => item.href === at) ? at : "/";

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
            <MenuButton label="Menu" aria-haspopup="dialog" aria-expanded={open} onClick={() => toggle(true)} />
          </nav>
        </div>
      </header>

      <dialog ref={menu} aria-label="Site menu" onClose={() => open && toggle(false)} className="menu" data-lenis-prevent>
        <div className="menu-stage" aria-hidden inert>
          {nav.map(({ href }) => {
            const [film, keep] = previews[href] ?? [];
            return (
              <div key={href} data-on={shown === href} style={{ "--keep": `${keep}%` } as CSSProperties}>
                {film ? <Film src={`/film/${film}.mp4`} active={open && shown === href} /> : <Mark variant="full" className="menu-mark" />}
              </div>
            );
          })}
        </div>
        <div className="menu-page">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-3">
              <Mark className="h-10 w-auto" />
              <Wordmark className="h-[0.95rem] w-auto" />
            </span>
            <MenuButton ref={closer} label="Close" onClick={() => toggle(false)} />
          </div>
          <nav aria-label="All pages" className="menu-list" style={{ "--n": nav.length } as CSSProperties}>
            <ul>
              {nav.map((item, i) => (
                <li key={item.href} style={{ "--i": i } as CSSProperties}>
                  <Link
                    href={item.href}
                    onClick={() => path === item.href && toggle(false)}
                    onPointerEnter={() => setAt(item.href)}
                    onFocus={() => setAt(item.href)}
                    aria-current={path === item.href ? "page" : undefined}
                    aria-description={item.note}
                    data-on={shown === item.href}
                    className="menu-item display"
                  >
                    {item.label}
                    {path === item.href && <Mark className="menu-here" />}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="menu-foot">
            <p>
              {site.fullName}, <span className="whitespace-nowrap">{site.campus}</span>
            </p>
            <p key={shown} aria-hidden className="menu-note">
              {nav.find((item) => item.href === shown)?.note}
            </p>
            {previews[shown] && <FilmToggle />}
          </div>
        </div>
      </dialog>
    </>
  );
}
