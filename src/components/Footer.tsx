import Link from "next/link";
import { nav, site } from "@/content/site";
import { ReplayIntro } from "./Intro";
import { Signature } from "./Signature";
import { SignOff } from "./SignOff";

const pages = nav.slice(1);
const half = Math.ceil(pages.length / 2);

export function Footer() {
  return (
    <footer className="on-dark relative z-[3] overflow-clip bg-obsidian px-[var(--gutter)] pt-14 pb-8 text-white">
      <SignOff className="mx-auto w-full max-w-[1680px]">
        {/* The logo's circuit lines run off the bottom of the page, so nothing sits below it on wide screens. */}
        <div data-sign-mark className="sign-seat">
          <Signature />
        </div>
        <div className="sign-name">
          <p className="display sign-word">
            <span>DSCS</span>
          </p>
          <p className="muted mt-5">
            {[site.fullName, site.school, site.campus].map((line) => (
              <span key={line} className="sign-rise">
                <span>{line} </span>
              </span>
            ))}
          </p>
        </div>
        <nav aria-label="Footer" className="sign-links">
          {[pages.slice(0, half), pages.slice(half)].map((group, i) => (
            <ul key={i} className="space-y-3">
              {group.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </nav>
        <div className="sign-note muted flex flex-wrap justify-between gap-x-8 gap-y-4 text-sm">
          <p>Only practise security techniques on systems you have permission to test.</p>
          <ReplayIntro />
        </div>
      </SignOff>
    </footer>
  );
}
