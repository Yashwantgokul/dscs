"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { committees, type Person } from "@/content/site";
import { Print } from "./Print";
import { Slot } from "./Slot";
import { sky } from "@/three/sky";
import type { SlotConfig } from "@/three/stage";

const scene: SlotConfig = {
  form: "dust",
  tone: "dark",
  constellation: true,
  ridge: { scale: 1.04, turn: -0.18, tilt: 0.04 },
};

function Portrait({ person, seed, sizes }: { person: Person; seed: number; sizes: string }) {
  return person.photo ? (
    <Image src={person.photo} alt="" fill sizes={sizes} className="object-cover grayscale" />
  ) : (
    <Print seed={seed} className="h-[72%] opacity-80" />
  );
}

/** Seats with a name are solid white; open seats are outlines. */
const cardTone = (person: Person) => (person.name ? "bg-white text-obsidian" : "bg-carbon text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.28)]");

/** On the home page (`home`) it is one section among others, and points to the full team page. */
export function TeamSky({ home = false }: { home?: boolean }) {
  const Title = home ? "h2" : "h1";
  const [year, setYear] = useState(committees[0].year);
  const committee = committees.find((c) => c.year === year)!;
  const { levels } = committee;
  const people = levels.flatMap((level) => level.people);
  /** Where each level starts in the list of people. */
  const starts = levels.map((_, i) => levels.slice(0, i).reduce((sum, level) => sum + level.people.length, 0));

  // Rendered as a plain list first; the constellation takes over where it can run well.
  const [able, setAble] = useState(false);
  const [asList, setAsList] = useState(false);
  const flying = able && !asList;
  const [selected, setSelected] = useState<number | null>(null);
  const profile = useRef<HTMLDialogElement>(null);
  const origin = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(max-width: 47.99rem)");
    const decide = () =>
      setAble(!calm.matches && !document.documentElement.classList.contains("no-webgl") && !(small.matches && people.length > 12));
    decide();
    calm.addEventListener("change", decide);
    small.addEventListener("change", decide);
    return () => {
      calm.removeEventListener("change", decide);
      small.removeEventListener("change", decide);
    };
  }, [people.length]);

  useEffect(() => {
    sky.levels = levels.map((level) => level.people.length);
    sky.cards.length = people.length;
    return () => {
      sky.levels = [];
    };
  }, [levels, people.length]);

  const layer = useCallback((el: HTMLElement | null) => { sky.layer = el; }, []);
  const hero = useCallback((el: HTMLElement | null) => { sky.hero = el; }, []);
  const caption = useCallback((el: HTMLElement | null) => { sky.caption = el; }, []);

  const open = (index: number, from: HTMLElement) => {
    origin.current = from;
    setSelected(index);
  };

  useEffect(() => {
    const dialog = profile.current;
    if (selected === null || !dialog) return;
    dialog.showModal();
    sky.open = true;
    window.dispatchEvent(new CustomEvent("menu:open", { detail: true }));
    const from = origin.current?.getBoundingClientRect();
    const to = dialog.getBoundingClientRect();
    if (from && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Grow out of the card that was picked.
      const x = from.left + from.width / 2 - (to.left + to.width / 2);
      const y = from.top + from.height / 2 - (to.top + to.height / 2);
      dialog.animate(
        [{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})`, opacity: 0.2 }, { transform: "none", opacity: 1 }],
        { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
  }, [selected]);

  const closed = () => {
    setSelected(null);
    sky.open = false;
    window.dispatchEvent(new CustomEvent("menu:open", { detail: false }));
  };

  const person = selected === null ? null : people[selected];

  const years = !home && committees.length > 1 && (
    <label className="flex items-center gap-3">
      Committee
      <select value={year} onChange={(e) => setYear(e.target.value)} className="field !w-auto !bg-obsidian !py-2">
        {committees.map((c) => (
          <option key={c.year}>{c.year}</option>
        ))}
      </select>
    </label>
  );

  const teamPage = home && (
    <Link href="/team" className="link">
      Open the team page
    </Link>
  );

  return (
    <section data-zone className="on-dark relative" style={flying ? { height: "440svh" } : undefined}>
      <div aria-hidden className="absolute inset-0 z-0 bg-obsidian" />
      <div className={flying ? "sticky top-0 z-[2] h-svh overflow-clip" : "relative overflow-x-clip"}>
        <div className="relative z-[2] mx-auto grid min-h-svh max-w-[1680px] items-center gap-x-10 px-[var(--gutter)] pt-20 pb-12 lg:grid-cols-[1.15fr_1fr]">
          <div ref={hero} className="order-2 lg:order-1">
            <Title className="display text-[length:var(--text-display)]">Many people. One print.</Title>
            <p className="lead mt-8">
              Every bright point in this fingerprint is someone who runs DSCS. {flying ? "Scroll to meet them." : "Meet them below."}
            </p>
            {/* Always takes its space, so the heading does not move when it appears. */}
            <button type="button" className={`link mt-8 ${able ? "" : "invisible"}`} onClick={() => setAsList(!asList)}>
              {asList ? "Show as a constellation" : "Show as a list"}
            </button>
          </div>
          <Slot config={scene} poster={home ? undefined : "team"} className="order-1 h-[48svh] lg:order-2 lg:h-[82svh]" />
        </div>

        {flying && (
          <>
            <ul ref={layer} className="absolute inset-0 z-[3] [pointer-events:none]">
              {people.map((p, i) => (
                <li key={year + p.role + i} ref={(el) => { sky.cards[i] = el; }} className="sky-seat">
                  <button
                    type="button"
                    onClick={(e) => open(i, e.currentTarget)}
                    onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) sky.focus = i; }}
                    onBlur={() => { sky.focus = -1; }}
                    className={`sky-card ${cardTone(p)}`}
                  >
                    <span className="sky-face">
                      <Portrait person={p} seed={i + 1} sizes="260px" />
                    </span>
                    <span className="sky-name">{p.name ?? p.role}</span>
                    <span className="sky-role">{p.name ? p.role : "To be announced"}</span>
                  </button>
                  <span aria-hidden className="sky-shade" />
                </li>
              ))}
            </ul>
            <div ref={caption} className="absolute inset-x-0 bottom-0 z-[4] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-linear-to-t from-obsidian from-55% to-transparent px-[var(--gutter)] pt-10 pb-6 text-[0.95rem] opacity-0 [pointer-events:none] *:[pointer-events:auto]">
              <p className="muted">Select someone to read more.</p>
              {years}
              {teamPage}
            </div>
          </>
        )}
      </div>

      {!flying && (
        <div className="relative z-[2] mx-auto max-w-[1680px] px-[var(--gutter)] pb-28">
          {years}
          {levels.map((level, l) => (
            <div key={year + level.title} className="mt-14 first:mt-10">
              <h3 className="border-t border-white/25 pt-5 text-xl font-semibold">{level.title}</h3>
              <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 xl:grid-cols-6">
                {level.people.map((p, n) => {
                  const i = starts[l] + n;
                  return (
                    <li key={p.role + n}>
                      <button type="button" onClick={(e) => open(i, e.currentTarget)} className="group w-full text-left">
                        <span className={`relative grid aspect-[4/5] place-items-center overflow-hidden rounded-xl ${cardTone(p)}`}>
                          <Portrait person={p} seed={i + 1} sizes="(min-width: 80rem) 17vw, 50vw" />
                        </span>
                        <span className="mt-4 block text-lg font-semibold underline-offset-4 group-hover:underline">{p.name ?? p.role}</span>
                        <span className="muted block">{p.name ? p.role : "To be announced"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {home && <p className="mt-12">{teamPage}</p>}
        </div>
      )}

      <dialog
        ref={profile}
        onClose={closed}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        aria-labelledby="profile-name"
        className="profile"
        data-lenis-prevent
      >
        {person && selected !== null && (
          <div className="grid sm:grid-cols-[2fr_3fr]">
            <div className="relative grid min-h-64 place-items-center overflow-hidden bg-[#e9e9e9]">
              <Portrait person={person} seed={selected + 1} sizes="360px" />
            </div>
            <div className="flex flex-col p-8 sm:min-h-[26rem] sm:p-10">
              <h2 id="profile-name" className="display text-3xl">{person.name ?? person.role}</h2>
              <p className="muted mt-2">{person.name ? [person.role, person.batch].filter(Boolean).join(", ") : "To be announced"}</p>
              {person.bio && <p className="mt-6">{person.bio}</p>}
              {person.duty && (
                <>
                  <h3 className="mt-6 font-semibold">What this role does</h3>
                  <p className="mt-1">{person.duty}</p>
                </>
              )}
              {person.links && (
                <p className="mt-6 flex gap-5">
                  {person.links.map((link) => (
                    <a key={link.href} href={link.href} className="link">{link.label}</a>
                  ))}
                </p>
              )}
              <button type="button" className="button mt-auto self-start" onClick={() => profile.current?.close()}>
                Close
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
