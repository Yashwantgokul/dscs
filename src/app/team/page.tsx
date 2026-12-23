import type { Metadata } from "next";
import { TeamSky } from "@/components/TeamSky";
import { Band, Heading } from "@/components/ui";
import { teams } from "@/content/site";

export const metadata: Metadata = { title: "Our Team" };

export default function Team() {
  return (
    <>
      <TeamSky />
      <Band zone={false} className="py-28">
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
