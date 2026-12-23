"use client";

import { useEffect, useMemo, useState } from "react";
import { Slot } from "./Slot";
import { react, stage, type SlotConfig } from "@/three/stage";

type Layer = { name: string; code: string; verdict: string };

const FLAW = 1;
const PATCHED = `app.get("/orders/:id", requireLogin, (req) =>
  orders.find({
    id: req.params.id,
    owner: req.user.id,
  })
)`;

/** Ordered top to bottom, matching the plates in the 3D model. */
const layers: Layer[] = [
  {
    name: "Authentication",
    code: `const user = await users.byEmail(email)
const ok = await argon2.verify(user.hash, password)
if (!ok) throw new Unauthorized()`,
    verdict: "This one holds. Passwords are checked against a slow hash and a bad login is refused.",
  },
  {
    name: "API",
    code: `app.get("/orders/:id", requireLogin, (req) =>
  orders.find({
    id: req.params.id,
  })
)`,
    verdict:
      "Found it. Being logged in was enough to read anyone's order: change the number in the address and you see someone else's. The query now asks for the owner too.",
  },
  {
    name: "Business logic",
    code: `for (const item of cart) {
  if (item.qty < 1) throw new BadRequest()
  total += priceOf(item.sku) * item.qty
}`,
    verdict: "This one holds. Prices come from the server and negative quantities are rejected.",
  },
  {
    name: "Database",
    code: `db.query(
  "SELECT * FROM orders WHERE id = $1",
  [id]
)`,
    verdict: "This one holds. The value is passed separately from the query, so it can't be injected.",
  },
];

/** A one-minute version of Capture The Code: read the system, find the flaw, fix it. */
export function FindTheFlaw() {
  const [selected, setSelected] = useState(0);
  const [checked, setChecked] = useState<number | null>(null);
  const [fixed, setFixed] = useState(false);

  useEffect(() => {
    stage.plate = selected;
    return () => {
      stage.plate = -1;
    };
  }, [selected]);

  const config = useMemo<SlotConfig>(
    () => ({
      form: fixed ? "busFixed" : "busBroken",
      tone: "dark",
      flow: 1,
      plates: true,
      scrollTurn: 0.35,
      ridge: { scale: 0.74, x: -0.3, tilt: 0.3, turn: 0.62 },
      sentinel: { scale: 0.5, x: 0.76, y: -0.3, turn: -0.5, pose: "think" },
    }),
    [fixed],
  );

  const check = () => {
    setChecked(selected);
    if (selected === FLAW) {
      setFixed(true);
      react("celebrate", 3200);
    }
  };

  const layer = layers[selected];
  const patched = fixed && selected === FLAW;

  return (
    <div className="grid items-center gap-x-10 gap-y-8 lg:grid-cols-[1fr_1.15fr]">
      <div className="order-2 min-w-0 lg:order-1">
        <div role="group" aria-label="Application layers" className="flex flex-wrap gap-2">
          {layers.map((item, i) => (
            <button
              key={item.name}
              type="button"
              aria-pressed={selected === i}
              className="chip"
              onClick={() => {
                setSelected(i);
                setChecked(fixed && i === FLAW ? FLAW : null);
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
        <pre className="code mt-5" tabIndex={0} aria-label={`${layer.name} code`}>
          <code>
            {(patched ? PATCHED : layer.code).split("\n").map((line, i) => (
              <span key={i} data-added={patched && line.includes("owner") ? "" : undefined}>
                {line}
              </span>
            ))}
          </code>
        </pre>
        <div className="mt-5 min-h-36" aria-live="polite">
          {checked === selected ? (
            <p className="max-w-[54ch] text-lg">{layer.verdict}</p>
          ) : fixed ? (
            <p className="muted max-w-[54ch] text-lg">The flaw was in the API, and it is fixed. This layer was fine.</p>
          ) : (
            <button type="button" className="button" onClick={check}>
              Patch this layer
            </button>
          )}
          {fixed && (
            <button
              type="button"
              className="link mt-4 block"
              onClick={() => {
                setFixed(false);
                setChecked(null);
                setSelected(0);
              }}
            >
              Break it again
            </button>
          )}
        </div>
      </div>
      <Slot config={config} className="order-1 h-[52svh] lg:order-2 lg:h-[84vh]" />
    </div>
  );
}
