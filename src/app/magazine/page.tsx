import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Wordmark } from "@/components/Mark";
import { Band, Heading, PageHero } from "@/components/ui";
import { hasMagazine, issues, magazine, site, type Issue } from "@/content/site";

export const metadata: Metadata = { title: "Magazine", description: magazine.text };

const IN_THE_MAKING = "In the making";

/** A cover with no picture on it: the live Byte stands in front and completes it. Sized in its own widths, like a printed page. */
function Cover({ issue }: { issue: Issue }) {
  return (
    <div className="grid h-full place-items-center [container-type:size]">
      <div className="aspect-[3/4] w-[min(100cqw,75cqh)] [container-type:inline-size]">
        <div className="flex h-full flex-col bg-linear-to-b from-white to-[#cfcfcf] p-[5cqw] text-[2.7cqw] leading-tight font-medium text-obsidian">
          <p className="flex justify-between">
            <span>{site.fullName}</span>
            <span>{issue.volume}</span>
          </p>
          <Wordmark className="mt-[4cqw] w-full" />
          <p className="mt-auto flex items-end justify-between text-[3.4cqw] font-semibold">
            <span>{magazine.name}</span>
            <span>{issue.file ? issue.published : IN_THE_MAKING}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function ReadLink({ issue }: { issue: Issue }) {
  return (
    <a href={issue.file} target="_blank" rel="noopener" className="button">
      Read {issue.volume} (PDF)
    </a>
  );
}

export default function Magazine() {
  if (!hasMagazine) notFound();
  const latest = issues[0];
  return (
    <>
      <PageHero
        poster="magazine"
        title={magazine.name}
        lead={magazine.text}
        tone="dark"
        config={{ form: "dust", tone: "light", byte: { scale: 0.72, y: -0.17, turn: -0.12, pose: "present" } }}
        behind={<Cover issue={latest} />}
      >
        {latest.file ? <ReadLink issue={latest} /> : <p className="font-semibold">{latest.volume} is in the making.</p>}
      </PageHero>
      <Band zone={false} className="py-24">
        <Heading>Issues</Heading>
        <ul className="mt-12 border-b border-black/20">
          {issues.map((issue) => (
            <li key={issue.volume} className="grid gap-x-10 gap-y-3 border-t border-black/20 py-8 lg:grid-cols-[1.15fr_1fr]">
              <h3 className="display text-3xl">{issue.title}</h3>
              <div>
                <p className="max-w-[52ch]">{issue.text}</p>
                <p className="muted mt-3">{[issue.volume, issue.file ? issue.published : IN_THE_MAKING].filter(Boolean).join(" · ")}</p>
                {issue.file && (
                  <p className="mt-6">
                    <ReadLink issue={issue} />
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Band>
    </>
  );
}
