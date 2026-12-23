import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { Band, Heading, PageHero } from "@/components/ui";
import { site } from "@/content/site";

export const metadata: Metadata = { title: "Contact" };

export default function Contact() {
  return (
    <>
      <PageHero
        poster="contact"
        title="Work with us."
        lead="Collaborations, talks, sponsorship and questions from students. Tell us which, and it reaches the right team."
        config={{ form: "signal", tone: "light", flow: 0.6, ridge: { scale: 0.95 }, scrollTurn: 0.6 }}
      />
      <Band zone={false} className="grid gap-16 py-24 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <Heading className="mb-10">Send a message</Heading>
          <ContactForm />
        </div>
        <div className="lg:pt-24">
          <h3 className="text-xl font-semibold">On campus</h3>
          <p className="muted mt-2 max-w-[36ch]">{site.address}</p>
          {site.email && (
            <>
              <h3 className="mt-10 text-xl font-semibold">Email</h3>
              <a href={`mailto:${site.email}`} className="link">{site.email}</a>
            </>
          )}
          {site.social.length > 0 && (
            <>
              <h3 className="mt-10 text-xl font-semibold">Elsewhere</h3>
              <ul>{site.social.map((s) => <li key={s.href}><a href={s.href} className="link">{s.label}</a></li>)}</ul>
            </>
          )}
        </div>
      </Band>
    </>
  );
}
