import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Band, Empty } from "@/components/ui";
import { writeups } from "@/content/site";
import { headingId, headingsOf } from "@/lib/headings";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => writeups.map(({ slug }) => ({ slug }));

const find = async ({ params }: Props) => {
  const { slug } = await params;
  return writeups.find((w) => w.slug === slug);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const writeup = await find(props);
  return { title: writeup && `${writeup.title} write-up`, description: writeup?.text };
}

/** One write-up. Plain on purpose: nothing moves behind text that is meant to be read closely. */
export default async function WriteupPage(props: Props) {
  const writeup = await find(props);
  if (!writeup) notFound();
  const { default: Body } = await import(`@/content/writeups/${writeup.slug}.mdx`);
  const headings = headingsOf(await readFile(path.join(process.cwd(), "src/content/writeups", `${writeup.slug}.mdx`), "utf8"));
  const facts = [
    ["Topic", writeup.topic],
    ["Level", writeup.level],
    ["Written by", writeup.author],
    ["Published", writeup.published],
  ].filter(([, value]) => value);

  return (
    <article>
      <Band tone="dark" zone={false} className="pt-36 pb-16 lg:pt-44 lg:pb-20">
        <Link href="/writeups" className="link">
          All write-ups
        </Link>
        <h1 className="display mt-8 text-[length:var(--text-display)]">{writeup.title}</h1>
        <p className="lead mt-8">{writeup.text}</p>
        {facts.length > 0 && (
          <dl className="mt-10 flex flex-wrap gap-x-14 gap-y-5">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt className="muted">{term}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {writeup.room && (
          <a href={writeup.room.href} target="_blank" rel="noopener" className="button mt-10">
            {writeup.room.label}
          </a>
        )}
      </Band>
      <Band zone={false} className="grid gap-x-16 gap-y-12 py-20 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div>
          {headings.length > 1 && (
            <nav aria-label="On this page" className="lg:sticky lg:top-28">
              <p className="font-semibold">On this page</p>
              <ol className="mt-4 space-y-2">
                {headings.map((heading) => (
                  <li key={heading}>
                    <a href={`#${headingId(heading)}`} className="muted underline-offset-[0.3em] hover:underline">
                      {heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </div>
        <div className="min-w-0">
          <div className="writeup">
            <Body />
          </div>
          {writeup.soon && (
            <div className="mt-14">
              <Empty title="The walkthrough is still being written.">The solution to each task will appear here.</Empty>
            </div>
          )}
        </div>
      </Band>
    </article>
  );
}
