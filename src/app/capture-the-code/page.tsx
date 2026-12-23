import type { Metadata } from "next";
import { FindTheFlaw } from "@/components/FindTheFlaw";
import { Band, Button, Heading, PageHero } from "@/components/ui";

export const metadata: Metadata = { title: "Capture The Code" };

const judged = [
  ["Security", "Is the vulnerability actually closed, or just hidden?"],
  ["Correctness", "Does everything that used to work still work?"],
  ["Scalability", "Does the fix hold up under load?"],
];
const flow = [
  ["Receive a broken system", "Each team gets the same working application, with flaws in it."],
  ["Find what is wrong", "Read the code, run it and trace how data moves through it."],
  ["Fix it properly", "Change the code so it is secure and still does its job."],
  ["Submit and be tested", "Automated tests score the fix. Some you can see, and some you can't."],
];
const pending = ["Rules and eligibility", "Registration", "Challenge repositories", "Live leaderboard", "Judges and mentors", "Sponsors and partners"];

export default function CaptureTheCode() {
  return (
    <>
      <PageHero
        poster="capture-the-code"
        title="Capture The Code"
        lead="The flagship DSCS hackathon. You don't start from a blank page. You start from a system that is already broken."
        config={{
          form: "busFixed",
          tone: "dark",
          flow: 1,
          plates: true,
          scrollTurn: 0.8,
          ridge: { scale: 0.86, tilt: 0.3, turn: 0.7 },
        }}
      />
      <Band tone="dark" zone={false} className="py-24">
        <Heading>How it runs</Heading>
        <ol className="mt-12 grid gap-x-10 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {flow.map(([title, text], i) => (
            <li key={title}>
              <span className="display text-5xl text-silver">{i + 1}</span>
              <h3 className="mt-5 text-xl font-semibold">{title}</h3>
              <p className="muted mt-2 max-w-[34ch]">{text}</p>
            </li>
          ))}
        </ol>
      </Band>
      <Band tone="dark" className="py-24">
        <Heading>Try one now</Heading>
        <p className="lead mt-6 mb-8">
          Each plate in the model is a layer of a small online shop. The lines are requests passing through it. Follow them down to
          where they fray.
        </p>
        <FindTheFlaw />
      </Band>
      <Band zone={false} className="py-28">
        <Heading>How fixes are scored</Heading>
        <dl className="mt-12 grid gap-10 lg:grid-cols-3">
          {judged.map(([term, text]) => (
            <div key={term}>
              <dt className="text-2xl font-semibold">{term}</dt>
              <dd className="muted mt-2 max-w-[36ch]">{text}</dd>
            </div>
          ))}
        </dl>
      </Band>
      <Band tone="studio" zone={false} className="grid gap-12 py-28 lg:grid-cols-2">
        <div>
          <Heading>Still to be announced</Heading>
          <p className="lead mt-6 mb-8">These open when the first edition is confirmed.</p>
          <Button href="/events">Watch the events page</Button>
        </div>
        <ul className="text-xl">
          {pending.map((item) => (
            <li key={item} className="border-t border-black/20 py-4">{item}</li>
          ))}
        </ul>
      </Band>
    </>
  );
}
