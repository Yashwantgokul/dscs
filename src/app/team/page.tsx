import type { Metadata } from "next";
import { Committee } from "@/components/Committee";
import { Band, Heading, PageHero } from "@/components/ui";
import { teams } from "@/content/site";

export const metadata: Metadata = { title: "Our Team" };

export default function Team() {
  return (
    <>
      <PageHero
        poster="team"
        title="The people behind DSCS."
        lead="Faculty who guide the society and students who run it."
        config={{ form: "helix", tone: "light", ridge: { scale: 1, tilt: 0.12, spin: 0.35 } }}
      />
      <Band zone={false} className="py-24">
        <Heading>Leadership</Heading>
        <Committee />
      </Band>
      <Band tone="dark" zone={false} className="py-28">
        <Heading>Working teams</Heading>
        <div className="mt-12 grid gap-12 lg:grid-cols-3">
          {teams.map((team) => (
            <div key={team.name}>
              <h3 className="text-2xl font-semibold">{team.name}</h3>
              <p className="muted mt-3 max-w-[40ch]">{team.text}</p>
            </div>
          ))}
        </div>
      </Band>
    </>
  );
}
