import type { Metadata } from "next";
import Link from "next/link";
import { Band, Button, Empty, Heading, PageHero } from "@/components/ui";
import { hasWriteups, resourceCategories, resources } from "@/content/site";

export const metadata: Metadata = { title: "Resources" };

export default function Resources() {
  return (
    <>
      <PageHero
        poster="resources"
        title="What we know, written down."
        lead="Write-ups, guides and research from members, kept so the next batch doesn't start from zero."
        config={{
          form: "strata",
          tone: "light",
          ridge: { scale: 0.8, x: -0.24, tilt: 0.5, turn: 0.6, spin: 0.12 },
          byte: { scale: 0.46, x: 0.78, y: -0.42, turn: -0.4, pose: "think" },
        }}
      />
      <Band zone={false} className="py-24">
        <Heading>By topic</Heading>
        {resources.length === 0 && (
          <div className="mt-10">
            <Empty title="No resources have been published yet.">These are the topics the library will cover.</Empty>
          </div>
        )}
        <ul className="mt-12 grid gap-x-10 md:grid-cols-2">
          {resourceCategories.map((category) => {
            const list = resources.filter((r) => r.category === category);
            return (
              <li key={category} className="border-t border-black/20 py-5">
                <h3 className="text-xl font-medium">{category}</h3>
                {category === "CTF write-ups" && hasWriteups && (
                  <p className="mt-3">
                    <Link href="/writeups" className="link">Read the write-ups</Link>
                  </p>
                )}
                {list.map((r) => (
                  <p key={r.href} className="mt-3">
                    <a href={r.href} className="link">{r.title}</a>
                    <span className="muted block">{r.author}, {r.published}</span>
                  </p>
                ))}
              </li>
            );
          })}
        </ul>
      </Band>
      <Band tone="dark" zone={false} className="flex flex-wrap items-center justify-between gap-8 py-24">
        <div>
          <Heading>Written something useful?</Heading>
          <p className="lead mt-5">Members can offer write-ups and learning material for review and publication.</p>
        </div>
        <Button href="/contact">Offer a write-up</Button>
      </Band>
    </>
  );
}
