import type { Metadata } from "next";
import { FilmHero } from "@/components/Film";
import { Band, Button, Heading } from "@/components/ui";
import { objectives } from "@/content/site";

export const metadata: Metadata = { title: "About" };

const structure = [
  ["Dean, SCOPE", "Oversees the society on behalf of the school."],
  ["Head of Department", "Connects the society's work to the department's."],
  ["Faculty Coordinators", "Guide activities and mentor the committee."],
  ["Programme Representatives", "Carry the voice of each academic programme."],
  ["Conveners and student teams", "Technical, Event Management and Outreach. They run the society day to day."],
];

export default function About() {
  return (
    <>
      <FilmHero
        film="practised"
        title="Cybersecurity,"
        endings={["studied.", "broken.", "fixed.", "practised."]}
        poster="about"
        lead="DSCS was set up so that students at VIT Chennai have somewhere to do security, not only study it."
        config={{
          form: "orbit",
          worn: "release",
          tone: "dark",
          ridge: { scale: 1.16, z: -1.6, tilt: 0.2 },
          sentinel: { scale: 0.92, y: -0.03, turn: -0.35, pose: "present" },
        }}
      />
      <Band tone="dark" zone={false} className="grid gap-16 py-28 lg:grid-cols-2">
        <div>
          <Heading>Vision</Heading>
          <p className="lead mt-6">To make cybersecurity a recognised, actively practised and respected discipline within the campus.</p>
        </div>
        <div>
          <Heading>Mission</Heading>
          <p className="lead mt-6">
            To bridge academic theory and real-world readiness through hands-on practice, mentorship, ethical security initiatives
            and industry engagement.
          </p>
        </div>
      </Band>
      <Band zone={false} className="py-28">
        <Heading>Objectives</Heading>
        <dl className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
          {objectives.map(([title, text]) => (
            <div key={title}>
              <dt className="text-xl font-semibold">{title}</dt>
              <dd className="muted mt-2 max-w-[32ch]">{text}</dd>
            </div>
          ))}
        </dl>
      </Band>
      <Band tone="studio" zone={false} className="grid gap-12 py-28 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <Heading>How it is governed</Heading>
          <p className="lead mt-6 mb-8">Responsibility runs from the school to the students, in this order.</p>
          <Button href="/team">Meet the team</Button>
        </div>
        <ol>
          {structure.map(([role, text]) => (
            <li key={role} className="grid gap-x-8 border-t border-black/20 py-5 sm:grid-cols-2">
              <span className="text-lg font-semibold">{role}</span>
              <span className="muted">{text}</span>
            </li>
          ))}
        </ol>
      </Band>
    </>
  );
}
