<<<<<<< HEAD
# DSCS website

Official site of the Department Society of Cyber Security, VIT Chennai.
Next.js, React Three Fiber, Three.js, Tailwind CSS, Lenis.

```
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Changing content

Text for initiatives, pillars, people, events, resources and contact details is in
`src/content/site.ts`. Empty lists show a plain "nothing yet" message, so leave them
empty until there is something real to publish. The Events page and every link to it stay hidden
until `events` has its first entry. Initiatives are planned, so that page is
hidden too: set `initiatives` to `true` in `show` to publish it. The contact form stays disabled until
`site.email` is set.

Photos of past events go in `photos/<event>` (for example `photos/guided-ctf`), as JPG or PNG. They are
shown in order of file name. `npm run photos` shrinks them, removes hidden data such as GPS location and
saves them to `public/showcase`; it also runs before `npm run dev` and `npm run build`. Commit
`public/showcase` and `src/content/photos.json`; the originals stay out of Git. The event's title, text,
date, facts and captions are in `showcase` in `site.ts`. Until an event has photos, its frames hold fingerprints
and short films of Sentinel, and the page says photos are coming soon.

Clips go in the same folder as the photos (MP4, MOV or WebM). `npm run photos` keeps the first 8 seconds, without
sound, and they play when a visitor reaches them. The first clip also plays on the home page. A film of a past
event goes in `public/recaps`, named in that event's `recap`.

Sponsors and companies go in `partners` in the same file, with logos in `public/partners`
(use the version meant for white backgrounds; they are shown in greyscale). The moving strip above
the footer invites partners until the list has an entry, then shows the list.

## How the 3D works

One canvas sits behind the text on every page and never unmounts.

- `src/components/Slot.tsx`: an empty box placed in the page layout. The 3D appears where
  the box is. Its `config` sets the shape, Sentinel's pose and the lighting tone.
- `src/three/Director.tsx`: follows the slots and blends between them on scroll and navigation.
- `src/three/Ridges.tsx`, `forms.ts`: the fingerprint lines and every shape they can take.
  To add a shape, add a function to `forms`.
- `src/three/Sentinel.tsx`: the robot, built in code. Poses are in `POSES`.
  The hoodie and its printed logo are in `Hoodie.tsx`; the folding hood is in `hood.ts`, and how
  often it goes up and down is `HOOD` in `Sentinel.tsx`.
- `src/three/hacker.ts`: the hooded hacker. The 404 page draws it from the ridges, and its eyes follow the visitor.
  Clicking on Sentinel, on any page, makes the same face break through the visor for a moment (`SHOWN` is how long).
  The visor's version is drawn in `faceMaterial` in `Sentinel.tsx`; change both together.
- `src/three/print.ts`: the logo's way off Sentinel's hoodie and back. A scene with `worn: "release"` lets
  it out as the visitor scrolls, and `worn: "return"` takes it back. `hold` keeps that section in place
  meanwhile; set the same number on the slot's `config` and on its `Band`.
- `src/three/opening.ts`: timing of the opening film, "One touch". The camera's path is in `flight.ts`;
  the finger, print, canyons and lights are in `Press.tsx`; the words are in `src/components/Intro.tsx`.
  It plays once per browser; the footer has a replay link.
- `src/components/Film.tsx`: the silent films behind the About and Community headlines and the home page's pillars.
  They are in `public/film`; to use your own footage, replace a file and the `.webp` still beside it. The About film
  needs four shots of 3 seconds, one for each last word of the headline. Phones, data saver and reduced motion get
  the still, except in the showcase, where phones play clips too.
- `src/components/SignOff.tsx`: the DSCS film in the footer of every page. Its timing and camera are at the top
  of the file, the pages that flip past are in `src/lib/pages.ts`, the letters in
  `src/lib/letters.ts` and the 3D in `src/lib/block.ts`. The logo that draws itself beside it is
  `src/components/Signature.tsx`, timed in `globals.css`. Once the latest
  event has photos, they take the place of the Sentinel stills. The grey veil over the fast part keeps it from flashing;
  leave it as it is. It plays once per visit to the page, and reduced motion gets the finished footer.
- `src/lib/mark.ts`: generates the fingerprint used by the logo, intro, emblem and 3D.

The team page turns every person in `committees` into a point in the fingerprint and a card in
the constellation; nothing else needs changing when people are added. Give each person a `name`,
and optionally `photo` (file in `public/people`, written as `"/people/name.jpg"`), `batch`, `bio`
and `links`. The motion is in `src/three/Constellation.tsx`, the card layout in `src/three/sky.ts`.

Each page shows a still image of its 3D from first paint, then swaps to the live canvas.
After changing the logo, Sentinel, the lighting or a page's opening scene, run
`npm run stills` (instructions at the top of `scripts/stills.mjs`) or the swap will jump.

Rendering stops when no slot is on screen. Reduced-motion settings are respected, and
browsers without WebGL keep the still images. `src/app/icon.svg` (the favicon) is a
static export of the mark and needs replacing by hand if the mark changes.
=======
# dscs
>>>>>>> e508c0ca3a4190ef38ef557678913f2d8a17966a
