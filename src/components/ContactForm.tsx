"use client";

import type { FormEvent } from "react";
import { site } from "@/content/site";

const purposes = [
  "Industry collaboration",
  "Speaker invitation",
  "Sponsorship",
  "Inter-college collaboration",
  "Membership",
  "Resource contribution",
  "Something else",
];

export function ContactForm() {
  const open = Boolean(site.email);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const subject = `${data.get("purpose")}: ${data.get("name")}`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(String(data.get("message")))}`;
  };
  return (
    <form onSubmit={submit} className="space-y-6">
      <label className="block">
        <span className="mb-2 block font-medium">What is this about?</span>
        <select name="purpose" className="field" defaultValue={purposes[0]}>
          {purposes.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-2 block font-medium">Your name</span>
        <input name="name" required autoComplete="name" className="field" />
      </label>
      <label className="block">
        <span className="mb-2 block font-medium">Message</span>
        <textarea name="message" required rows={6} className="field" />
      </label>
      <button type="submit" disabled={!open} className="button">
        Write the email
      </button>
      <p className="muted">
        {open
          ? "This opens your email app with the message filled in, so you keep a copy."
          : "The society's email address hasn't been published yet, so messages can't be sent from here."}
      </p>
    </form>
  );
}
