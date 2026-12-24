import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Band, Button, Empty, Heading, PageHero } from "@/components/ui";
import { events, hasEvents, show, type SocietyEvent } from "@/content/site";

export const metadata: Metadata = { title: "Events" };
// Re-sorts events into upcoming and past without a redeploy.
export const revalidate = 3600;

const format = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" });

function EventRow({ event, past }: { event: SocietyEvent; past?: boolean }) {
  const { registration } = event;
  return (
    <li className="grid gap-x-10 gap-y-4 border-t border-black/20 py-10 lg:grid-cols-[1fr_1.4fr_auto]">
      <div>
        <h3 className="text-2xl font-semibold">{event.title}</h3>
        <p className="muted mt-2">
          <time dateTime={event.start}>{format.format(new Date(event.start))}</time>
          <br />
          {event.venue}
        </p>
      </div>
      <div>
        <p>{event.text}</p>
        <p className="muted mt-2">Open to: {event.eligibility}</p>
        {past && event.recap && (
          <video src={event.recap} controls playsInline preload="metadata" aria-label={`Film of ${event.title}`} className="mt-6 aspect-video w-full rounded-lg bg-obsidian" />
        )}
      </div>
      <div>
        {past ? (
          event.report && <a className="link" href={event.report}>Read the report</a>
        ) : registration?.status === "open" && registration.href ? (
          <a className="button" href={registration.href}>Register</a>
        ) : (
          <p className="muted">{registration?.status === "closed" ? "Registration closed" : "Registration opens soon"}</p>
        )}
      </div>
    </li>
  );
}

export default function Events() {
  if (!hasEvents) notFound();
  const now = Date.now();
  const sorted = [...events].sort((a, b) => +new Date(a.start) - +new Date(b.start));
  const upcoming = sorted.filter((e) => +new Date(e.start) >= now);
  const past = sorted.filter((e) => +new Date(e.start) < now).reverse();
  return (
    <>
      <PageHero
        poster="events"
        title="What's on."
        lead="Workshops, clinics, talks and competitions, with everything you need to turn up."
        config={{ form: "orbit", tone: "light", ridge: { scale: 1.04, tilt: 0.35, spin: 0.15 }, scrollTurn: 0.4 }}
      />
      <Band zone={false} className="py-24">
        <Heading>Upcoming</Heading>
        <div className="mt-10">
          {upcoming.length ? (
            <ul>{upcoming.map((e) => <EventRow key={e.title + e.start} event={e} />)}</ul>
          ) : (
            <Empty title="Nothing is scheduled yet.">
              <p className="mb-6">New events are listed here with their date, venue and registration link.</p>
              <Button href={show.initiatives ? "/initiatives" : "/community"}>{show.initiatives ? "Browse initiatives" : "Join DSCS"}</Button>
            </Empty>
          )}
        </div>
      </Band>
      {past.length > 0 && (
        <Band tone="studio" zone={false} className="py-24">
          <Heading>Past</Heading>
          <ul className="mt-10">{past.map((e) => <EventRow key={e.title + e.start} event={e} past />)}</ul>
        </Band>
      )}
    </>
  );
}
