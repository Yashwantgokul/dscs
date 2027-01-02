import Link from "next/link";
import { framesOf, hasShowcase, showcase } from "@/content/site";
import { FilmToggle } from "./Film";
import { Picture } from "./Showcase";
import { Slot } from "./Slot";
import { Band, Button, Heading } from "./ui";

/** Home page: the events DSCS has run, with the latest one named and three of its photos. */
export function ShowcaseTeaser() {
  if (!hasShowcase) return null;
  const event = showcase[0];
  const { frames, real } = framesOf(event);
  // The first clip, if there is one, plays between two photos.
  const clip = frames.find((frame) => frame.video);
  const stills = frames.filter((frame) => !frame.video);
  const fan = clip && stills.length > 1 ? [stills[0], clip, stills[1]] : frames.slice(0, 3);
  return (
    <Band tone="studio" className="py-24">
      <div className="grid items-center gap-x-10 lg:grid-cols-[1.25fr_1fr]">
        <div className="order-2 lg:order-1">
          <Heading className="uppercase">Our events</Heading>
          <p className="lead mt-6">What DSCS has run so far, and the people who turned up for it.</p>
          <p className="mt-6 mb-9 text-lg">
            <span className="muted">Latest: </span>
            <span className="font-semibold">{event.title}</span>
            {event.date && <span className="muted">, {event.date}</span>}
          </p>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <Button href="/showcase">{real ? "See the photos" : "Open the showcase"}</Button>
            {clip && <FilmToggle />}
          </div>
        </div>
        <Slot
          className="order-1 h-[46svh] lg:order-2 lg:h-[62svh]"
          config={{ form: "flag", tone: "light", flow: 0.3, ridge: { scale: 1, turn: -0.3 }, scrollTurn: 0.6 }}
        />
      </div>
      <Link href="/showcase" className="fan mt-14" aria-label={`Open the ${event.title} showcase`}>
        {fan.map((frame, i) => (
          <span key={frame.id} className="fan-photo">
            <Picture frame={frame} index={i} title={event.title} sizes="33vw" />
          </span>
        ))}
      </Link>
    </Band>
  );
}
