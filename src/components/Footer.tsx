import Link from "next/link";
import { nav, site } from "@/content/site";
import { ReplayIntro } from "./Intro";

const pages = nav.slice(1);
const half = Math.ceil(pages.length / 2);

export function Footer() {
  return (
    <footer className="on-dark relative z-[3] bg-obsidian px-[var(--gutter)] pt-20 pb-10 text-white">
      <div className="mx-auto grid max-w-[1680px] gap-12 lg:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <p className="display text-3xl">DSCS</p>
          <p className="muted mt-4 max-w-[36ch]">
            {site.fullName}
            <br />
            {site.school}
            <br />
            {site.campus}
          </p>
        </div>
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
      </div>
      <div className="muted mx-auto mt-20 flex max-w-[1680px] flex-wrap justify-between gap-4 text-sm">
        <p>Only practise security techniques on systems you have permission to test.</p>
        <ReplayIntro />
      </div>
    </footer>
  );
}
