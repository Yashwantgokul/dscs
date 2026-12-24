import Link from "next/link";
import { framesOf, hasShowcase, showcase } from "@/content/site";
import { Picture } from "./Showcase";
import { Slot } from "./Slot";
import { Band, Button, Heading } from "./ui";

/** Home page: the latest event, its flag and three of its photos. */
export function ShowcaseTeaser() {
  if (!hasShowcase) return null;
  const event = showcase[0];
  const { frames, real } = framesOf(event);
  return (
    <Band tone="studio" className="py-24">
      <div className="grid items-center gap-x-10 lg:grid-cols-[1.25fr_1fr]">
        <div className="order-2 lg:order-1">
          <Heading className="uppercase">{event.title}</Heading>
          <p className="lead mt-6 mb-9">{event.text}</p>
          <Button href="/showcase">{real ? "See the photos" : "Open the showcase"}</Button>
        </div>
        <Slot
          className="order-1 h-[46svh] lg:order-2 lg:h-[62svh]"
          config={{ form: "flag", tone: "light", flow: 0.3, ridge: { scale: 1, turn: -0.3 }, scrollTurn: 0.6 }}
        />
      </div>
      <Link href="/showcase" data-cursor="Open" className="fan mt-14" aria-label={`Open the ${event.title} showcase`}>
        {frames.slice(0, 3).map((frame, i) => (
          <span key={frame.id} className="fan-photo">
            <Picture frame={frame} index={i} title={event.title} sizes="33vw" />
          </span>
        ))}
      </Link>
    </Band>
  );
}
