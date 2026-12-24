import { FindTheFlaw } from "@/components/FindTheFlaw";
import { InitiativeList } from "@/components/InitiativeList";
import { Intro } from "@/components/Intro";
import { Partners } from "@/components/Partners";
import { Pillars } from "@/components/Pillars";
import { ShowcaseTeaser } from "@/components/ShowcaseTeaser";
import { Slot } from "@/components/Slot";
import { TeamSky } from "@/components/TeamSky";
import { Band, Button, Heading } from "@/components/ui";
import { highlights, show } from "@/content/site";

export default function Home() {
  return (
    <>
      <Intro />

      <Band tone="studio" hold={0.7} className="grid min-h-svh items-center gap-x-6 pt-20 pb-12 lg:grid-cols-[1.25fr_1fr] lg:pt-16">
        <div className="order-2 lg:order-1">
          <h1 className="display text-[length:var(--text-display)] uppercase">
            Beyond the known. <br />
            Secure the unknown.
          </h1>
          <p className="lead mt-7">
            The Department Society of Cyber Security at VIT Chennai. A community of thinkers, builders and defenders shaping a more
            secure digital world.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
            <Button href="/about">Discover DSCS</Button>
            <Button href={show.initiatives ? "/initiatives" : "/team"} quiet>
              {show.initiatives ? "Explore our initiatives" : "Meet the team"}
            </Button>
          </div>
        </div>
        <div className="order-1 lg:order-2">
          <Slot
            poster="home"
            className="h-[50svh] lg:h-[88svh]"
            config={{
              // The rings of the next scene, which the logo unravels into.
              form: "orbit",
              worn: "release",
              hold: 0.7,
              tone: "light",
              ridge: { scale: 1.16, z: -1.6, tilt: 0.2 },
              sentinel: { scale: 0.92, y: -0.03, turn: -0.12 },
            }}
          />
        </div>
      </Band>

      <Partners hero />

      <Band className="grid min-h-svh items-center gap-x-10 py-24 lg:grid-cols-[1.25fr_1fr] lg:py-10">
        <div className="order-2 lg:order-1">
          <Heading className="uppercase">A community built on security, knowledge and innovation.</Heading>
          <div className="mt-10 grid max-w-[62rem] gap-x-10 gap-y-6 text-lg md:grid-cols-2">
            <p>
              DSCS is the cybersecurity society of the School of Computer Science and Engineering. It exists because reading about
              attacks is not the same as stopping one.
            </p>
            <p>
              It brings together students, faculty, researchers and industry professionals, so what is taught in class gets
              practised, reviewed and put to use.
            </p>
          </div>
        </div>
        <Slot
          className="order-1 h-[50svh] lg:order-2 lg:h-[80svh]"
          config={{
            form: "orbit",
            tone: "light",
            ridge: { scale: 1.16, z: -1.6, tilt: 0.2, roll: 0.12 },
            sentinel: { scale: 0.82, y: -0.03, turn: -0.32, pose: "present" },
          }}
        />
      </Band>

      <Band tone="dark" className="py-24">
        <Heading className="uppercase">Find the flaw. Fix the system.</Heading>
        <p className="lead mt-6 mb-10">
          One of these four layers is leaking data. Read the code, then patch it.
        </p>
        <FindTheFlaw />
      </Band>

      <ShowcaseTeaser />

      {show.initiatives && (
        <Band className="py-24">
          <Heading className="mb-6 max-w-[16ch]">What we do together.</Heading>
          <InitiativeList />
          <div className="mt-10">
            <Button href="/initiatives">See all initiatives</Button>
          </div>
        </Band>
      )}

      <Band tone="dark" className="py-24 lg:pt-32 lg:pb-0" zone>
        <Heading>Six pillars hold the society up.</Heading>
        <Pillars />
      </Band>

      <Band tone="studio" className="grid min-h-svh items-center gap-x-10 py-24 lg:grid-cols-[1fr_1fr]">
        <div className="order-2 lg:order-1">
          <Heading>Every individual has a unique identity. DSCS gives it a collective purpose.</Heading>
          <dl className="mt-10 grid max-w-[52rem] gap-x-10 gap-y-7 md:grid-cols-2">
            {[
              ["The fingerprint", "One person. No two are the same."],
              ["The circuit lines", "The same identity, carried into the digital world."],
              ["The shared structure", "Separate ridges that only make sense together."],
              ["The upward direction", "Growth, ambition and learning."],
            ].map(([term, text]) => (
              <div key={term}>
                <dt className="text-lg font-semibold">{term}</dt>
                <dd className="muted mt-1">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <Slot
          className="order-1 h-[50svh] lg:order-2 lg:h-[88vh]"
          config={{ form: "fingerprint", tone: "light", flow: 0.5, scrollTurn: 1.5, ridge: { scale: 1.06, turn: 0 } }}
        />
      </Band>

      <TeamSky home />

      {highlights.length > 0 && (
        <Band zone={false} className="py-28">
          <Heading>Work by our members.</Heading>
          <ul className="mt-10 grid gap-10 md:grid-cols-3">
            {highlights.slice(0, 3).map((item) => (
              <li key={item.title}>
                <h3 className="text-xl font-semibold">{item.title}</h3>
                <p className="muted">{item.kind}</p>
                <p className="mt-3">{item.text}</p>
              </li>
            ))}
          </ul>
        </Band>
      )}

      <Band tone="studio" hold={0.5} className="grid min-h-svh items-center gap-x-10 py-24 lg:grid-cols-[1.25fr_1fr]">
        <div className="order-2 lg:order-1">
          <h2 className="display text-[length:var(--text-display)] uppercase">
            Your identity. <br />
            Your skills. <br />
            Your community.
          </h2>
          <p className="lead mt-7">Whatever year you are in and whatever you already know, there is a place to start.</p>
          <div className="mt-9">
            <Button href="/community">Join DSCS</Button>
          </div>
        </div>
        <Slot
          className="order-1 h-[50svh] lg:order-2 lg:h-[88vh]"
          config={{
            form: "orbit",
            worn: "return",
            hold: 0.5,
            tone: "light",
            ridge: { scale: 1.16, z: -1.6, tilt: 0.2 },
            sentinel: { scale: 0.92, y: -0.03, turn: -0.2, pose: "wave" },
          }}
        />
      </Band>
    </>
  );
}
