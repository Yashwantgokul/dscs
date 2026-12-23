import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Slot } from "@/components/Slot";
import { Band, Button, PageHero } from "@/components/ui";
import { hasEvents, initiatives, show } from "@/content/site";

export const metadata: Metadata = { title: "Initiatives" };

export default function Initiatives() {
  if (!show.initiatives) notFound();
  return (
    <>
      <PageHero
        poster="initiatives"
        title="Learn it by doing it."
        lead="Six programmes, from a first workshop to a contribution other people depend on."
        config={{
          form: "mobius",
          tone: "light",
          ridge: { scale: 0.33, x: -0.56, y: 0.36, z: 0.9, tilt: 0.3, spin: 0.5 },
          sentinel: { scale: 0.82, x: 0.2, y: -0.03, turn: -0.22, pose: "hold" },
        }}
      />
      {initiatives.map((item, i) => (
        <Band key={item.id} id={item.id} tone={i % 2 ? "light" : "dark"} className="grid items-center gap-x-10 py-20 lg:min-h-[80vh] lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <h2 className="display text-[length:var(--text-title)]">{item.title}</h2>
            <p className="lead mt-6">{item.text}</p>
            <p className="muted mt-6">{item.covers.join(", ")}</p>
          </div>
          <Slot
            className="order-1 h-[42svh] lg:order-2 lg:h-[64vh]"
            config={{
              form: item.form,
              tone: i % 2 ? "light" : "dark",
              flow: i % 2 ? 0 : 0.4,
              scrollTurn: 1.1,
              ridge: { scale: 0.95, tilt: 0.32, turn: item.form === "signal" ? 0 : 0.3 },
            }}
          />
        </Band>
      ))}
      <Band zone={false} className="flex flex-wrap items-center justify-between gap-8 py-24">
        <p className="lead">
          {hasEvents ? "Dates and registration for each programme are published on the events page." : "Want to take part in these, or help run one?"}
        </p>
        <Button href={hasEvents ? "/events" : "/community"}>{hasEvents ? "See events" : "Join DSCS"}</Button>
      </Band>
    </>
  );
}
