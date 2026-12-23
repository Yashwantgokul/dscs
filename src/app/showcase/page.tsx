import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PhotoWalk } from "@/components/Showcase";
import { Band, PageHero } from "@/components/ui";
import { framesOf, hasShowcase, shownEvents } from "@/content/site";

export const metadata: Metadata = { title: "Showcase" };

export default function ShowcasePage() {
  if (!hasShowcase) notFound();
  return shownEvents.map((event, i) => {
    const { frames, real } = framesOf(event);
    const when = [event.date, event.venue].filter(Boolean).join(", ");
    return (
      <div key={event.slug} id={event.slug}>
        <PageHero
          poster={i === 0 ? "showcase" : undefined}
          title={event.title}
          lead={event.text}
          config={{ form: "flag", tone: "dark", flow: 0.5, ridge: { scale: 1, turn: -0.3, tilt: 0.05 }, scrollTurn: 0.5 }}
        >
          {when && <p className="font-semibold">{when}</p>}
          {!real && (
            <p className="muted max-w-[46ch]">
              Preview, only on this computer. The page goes public once there are photos in photos/{event.slug}.
            </p>
          )}
        </PageHero>
        <PhotoWalk event={event} frames={frames} />
        {event.facts && event.facts.length > 0 && (
          <Band zone={false} className="py-24">
            <dl className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {event.facts.map(([term, text]) => (
                <div key={term}>
                  <dt className="text-xl font-semibold">{term}</dt>
                  <dd className="muted mt-2 max-w-[40ch]">{text}</dd>
                </div>
              ))}
            </dl>
          </Band>
        )}
      </div>
    );
  });
}
