"use client";

import Image from "next/image";
import { useState } from "react";
import { committees, type Person } from "@/content/site";
import { Mark } from "./Mark";

function People({ title, people }: { title: string; people: Person[] }) {
  return (
    <div className="mt-14">
      <h3 className="text-2xl font-semibold">{title}</h3>
      <ul className="mt-6 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {people.map((person, i) => (
          <li key={person.role + i}>
            <div className="studio relative grid aspect-[4/5] place-items-center overflow-hidden rounded-sm">
              {person.photo ? (
                <Image src={person.photo} alt={person.name ?? person.role} fill sizes="(min-width: 64rem) 25vw, 50vw" className="object-cover grayscale" />
              ) : (
                <Mark variant="full" className="h-1/2 opacity-25" />
              )}
            </div>
            <p className="mt-4 text-lg font-semibold">{person.name ?? person.role}</p>
            <p className="muted">{person.name ? [person.role, person.batch].filter(Boolean).join(", ") : "To be announced"}</p>
            {person.bio && <p className="mt-2">{person.bio}</p>}
            {person.links && (
              <p className="mt-2 flex gap-4">
                {person.links.map((link) => (
                  <a key={link.href} href={link.href} className="link">
                    {link.label}
                  </a>
                ))}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Committee() {
  const [year, setYear] = useState(committees[0].year);
  const committee = committees.find((c) => c.year === year)!;
  return (
    <>
      {committees.length > 1 && (
        <label className="mt-8 flex items-center gap-4">
          Committee
          <select value={year} onChange={(e) => setYear(e.target.value)} className="field !w-auto">
            {committees.map((c) => (
              <option key={c.year}>{c.year}</option>
            ))}
          </select>
        </label>
      )}
      <People title="Faculty leadership" people={committee.faculty} />
      <People title="Core committee" people={committee.core} />
    </>
  );
}
