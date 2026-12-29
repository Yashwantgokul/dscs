import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Band, Button, Heading, PageHero } from "@/components/ui";
import { hasWriteups, writeups } from "@/content/site";

export const metadata: Metadata = { title: "Write-ups" };

export default function Writeups() {
  if (!hasWriteups) notFound();
  return (
    <>
      <PageHero
        poster="writeups"
        title="How we found the flag."
        lead="Challenges solved step by step, wrong turns included, so you can follow the thinking and not only the answer."
        config={{
          form: "flag",
          tone: "dark",
          flow: 0.4,
          ridge: { scale: 0.8, x: -0.3, turn: -0.3 },
          byte: { scale: 0.46, x: 0.78, y: -0.42, turn: -0.4, pose: "think" },
        }}
      />
      <Band zone={false} className="py-24">
        <Heading>All write-ups</Heading>
        <ul className="mt-12 border-b border-black/20">
          {writeups.map((w) => (
            <li key={w.slug} className="border-t border-black/20">
              <Link href={`/writeups/${w.slug}`} className="group grid gap-x-10 gap-y-3 py-8 lg:grid-cols-[1.15fr_1fr]">
                <span className="display text-3xl underline-offset-[0.2em] group-hover:underline">{w.title}</span>
                <span>
                  <span className="block max-w-[52ch]">{w.text}</span>
                  <span className="muted mt-3 block">
                    {[w.topic, w.level, w.author, w.published, w.soon && "Walkthrough coming soon"].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Band>
      <Band tone="dark" zone={false} className="flex flex-wrap items-center justify-between gap-8 py-24">
        <div>
          <Heading>Solved something?</Heading>
          <p className="lead mt-5">Members can offer a write-up once the challenge has closed and its organisers allow it.</p>
        </div>
        <Button href="/contact">Offer a write-up</Button>
      </Band>
    </>
  );
}
