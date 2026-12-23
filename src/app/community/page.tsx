import type { Metadata } from "next";
import { Band, Button, Empty, Heading, PageHero } from "@/components/ui";
import { highlights } from "@/content/site";

export const metadata: Metadata = { title: "Community" };

const faq = [
  ["Who can join?", "Eligibility is set by the society's faculty coordinators. The confirmed criteria will be published here before applications open."],
  ["Do I need security experience?", "The society's programmes run across academic years, and starting from the basics is part of the design."],
  ["What will I do as a member?", "Take part in workshops, code reviews, Blue Team Day and open-source work, and help run them as you gain experience."],
  ["What is expected of me?", "Ethical practice. Techniques learned here are only ever used on systems you have permission to test."],
];

export default function Community() {
  return (
    <>
      <PageHero
        poster="community"
        title="Find your people."
        lead="Students, faculty, researchers and industry professionals who care about the same problems."
        config={{
          form: "fingerprint",
          tone: "light",
          ridge: { scale: 1.15, z: -1.5 },
          sentinel: { scale: 0.82, y: -0.03, turn: -0.2, pose: "wave" },
        }}
      />
      <Band zone={false} className="grid gap-12 py-28 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <Heading>Membership</Heading>
          <p className="lead mt-6 mb-8">Applications have not opened yet. If you want to ask something first, write to us.</p>
          <Button href="/contact">Ask about membership</Button>
        </div>
        <div>
          {faq.map(([q, a]) => (
            <details key={q} className="group border-t border-black/20 py-5">
              <summary className="flex cursor-pointer list-none justify-between gap-6 text-xl font-medium">
                {q}
                <span aria-hidden className="transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="muted mt-3 max-w-[60ch]">{a}</p>
            </details>
          ))}
        </div>
      </Band>
      <Band tone="dark" zone={false} className="grid gap-16 py-28 lg:grid-cols-2">
        <div>
          <Heading>Mentorship</Heading>
          <p className="lead mt-6">
            Seniors help juniors choose a direction, review their work and get through the parts that are hard to learn alone.
          </p>
        </div>
        <div>
          <Heading>Student showcase</Heading>
          <div className="mt-8">
            {highlights.length ? (
              <ul className="space-y-6">
                {highlights.map((h) => (
                  <li key={h.title}>
                    <h3 className="text-xl font-semibold">{h.title}</h3>
                    <p className="muted">{h.text}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="The first entries are still being verified.">Projects, research and achievements appear here once confirmed.</Empty>
            )}
          </div>
        </div>
      </Band>
    </>
  );
}
