<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brochure/logo/DSCS-fingerprint-white.svg">
    <img src="brochure/logo/DSCS-fingerprint-black.svg" alt="DSCS fingerprint logo" width="150">
  </picture>
</p>

<h1 align="center">DSCS website</h1>

<p align="center">
  The site of the Department Society of Cyber Security, VIT Chennai,<br>
  and the files behind its brochure, ID cards, stickers and sponsor video.
</p>

Built with Next.js, React Three Fiber, Three.js, Tailwind CSS and Lenis.

- [Run it](#run-it)
- [Change the content](#change-the-content)
- [Print and video](#print-and-video)
- [What is where](#what-is-where)
- [How the 3D works](#how-the-3d-works)

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
npm install
npm run dev                  # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the site on your computer and updates it as you edit |
| `npm run build`, then `npm start` | Builds the finished site and runs it |
| `npm run typecheck` | Checks the code for type errors |
| `npm run photos` | Prepares event photos and clips. Also runs by itself before `dev` and `build` |
| `npm run stills` | Retakes the still image of each page's 3D scene |

This version of Next.js differs from older ones. Read [AGENTS.md](AGENTS.md) before changing code.

## Change the content

Almost everything the committee will want to change is in [`src/content/site.ts`](src/content/site.ts).
Leave a list empty until there is something real to put in it: the site copes with empty lists and never
needs placeholder text.

| To change | Edit in `site.ts` | Good to know |
| --- | --- | --- |
| Events | `events` | The Events page and its links are hidden until the first entry |
| Past events | `showcase` | Photos are added separately, see below |
| Committee | `committees` | Listed by level, from the Dean down. The team page's 3D tree updates by itself |
| Partners and sponsors | `partners` | One moving row for each kind. The strip invites sponsors until there is an entry |
| Write-ups | `writeups` | The page and its links are hidden until the first entry. Each one also has a file, see below |
| Magazine | `issues` | The page and its links are hidden until the first entry. An issue without a `file` is shown as in the making, see below |
| Initiatives | `initiatives` | Hidden until `show.initiatives` is `true` |
| Resources, member work | `resources`, `highlights` | Only add member work the committee has verified |
| Contact details | `site` | The contact form stays closed until `site.email` is set |

### Add an event

```ts
export const events: SocietyEvent[] = [
  {
    title: "Event name",
    start: "2027-01-20T14:00:00+05:30",
    venue: "Where it is",
    text: "What happens, in a sentence or two.",
    eligibility: "Who can come",
    registration: { status: "open", href: "https://..." }, // or "soon", or "closed"
  },
];
```

It moves from Upcoming to Past by itself, within about an hour of its start time. Afterwards you can add a
`report` link, or a `recap` film: put the file in `public/recaps` and write it as `"/recaps/name.mp4"`.

### Add photos of a past event

1. Put the originals in `photos/<event>`, for example `photos/guide-to-flag`. Use JPG or PNG for photos and MP4,
   MOV or WebM for clips. They appear in order of file name.
2. Run `npm run photos`. It shrinks them, removes hidden data such as GPS location and saves them to
   `public/showcase`. Clips are cut to their first 8 seconds, without sound.
3. Set the event's title, text, date, facts and captions in `showcase`.
4. Commit `public/showcase` and `src/content/photos.json`. The originals stay out of Git, so keep your own copy.

The first clip also plays on the home page. Until an event has photos, its frames show fingerprints and short
films of the robot, and the page says photos are coming soon.

### Add a write-up

1. Add an entry to `writeups`. Its `slug` is its address, for example `guide-to-flag`.
2. Write it in Markdown in `src/content/writeups/<slug>.mdx`. Each `## heading` goes in the list beside the text.
   `guide-to-flag.mdx` has a task to copy at the top.
3. Put screenshots in `public/writeups/<slug>` and write them as `![What it shows](/writeups/<slug>/name.png)`.
4. Write flags as `<Flag is="THM{...}" />`, which keeps them covered until they are clicked. Anywhere else, text with
   `{` or `<` in it must be in backticks or a code block, or the build stops with an error.

Only publish once the challenge has closed and its organisers allow it. Write up a real vulnerability only after it is
fixed and the owner has agreed.

### Publish a magazine issue

1. Put the finished PDF in `public/magazine`.
2. In its entry in `issues`, set `file` to `"/magazine/name.pdf"` and `published` to the month, for example `"January 2027"`.
   The page then offers it to read instead of saying it is in the making.
3. Add the next issue above it once you want to announce it.

### Add people and sponsors

- **People:** give each one a `name` and, if you like, a `photo`, `batch`, `bio` and `links`. Photos go in
  `public/people` and are written as `"/people/name.jpg"`.
- **Partners and sponsors:** set `kind` to `"community"` or `"sponsor"` to choose the row. Logos go in
  `public/partners` and are written as `"/partners/name.svg"`. Use the version meant for white backgrounds; they
  keep their own colours. Without a logo, the name is set in type. Only add organisations that have agreed to be
  listed.

## Print and video

Each of these is made by a script. Edit the text near the top of the script, then run it. They use the Chrome
installed on your computer.

| What | Command | What you get |
| --- | --- | --- |
| [Sponsorship brochure](brochure) | `node brochure/build.mjs` | PDFs in indigo and black |
| [Magazine covers](magazine) | `node magazine/build.mjs` | The front and back cover of the monthly magazine: PDFs with 3 mm bleed and PNGs to share. Set the month, the headline and its answer at the top of the file; add `byte` to draw Byte again after changing his poses |
| [CTF playbook cover](playbook) | `node playbook/build.mjs` | A PDF with 3 mm bleed and a PNG to share. The squares on Byte's flag are a message in binary, set at the top of the file; add `byte` after changing it |
| [Event ID cards](idcard) | `node idcard/build.mjs` | A6 cards, front and back, for four roles. PDFs with 3 mm bleed |
| [Member ID cards](idcard) | `node idcard/members.mjs` | A6 cards with a photo on the front, one for everyone in the list, and a blank one |
| [Member ID cards with Byte](idcard) | `node idcard/members.mjs byte` | The same, with Byte behind the photo and a QR code on the back. Its links and handles are at the top of `idcard/byte.mjs` |
| [Neck tags](idcard) | `node idcard/tag.mjs` | Lanyards for the event card, the member card and the core team, 20 x 900 mm, in black and in white. PDFs with 3 mm bleed |
| [Black polo tee](polo) | `node polo/build.mjs` | The chest, sleeve and back prints at real size, a name print for everyone in the member list, and a picture of the shirt |
| [Stickers](stickers) | `node stickers/build.mjs` | A 600 dpi PNG of each sticker, and an A4 sheet to cut out |
| [Community badge](badge) | `node badge/build.mjs` | A PNG with a clear background and a 58 mm round badge as a PDF with 3 mm bleed. The marks round the rim are a message in binary, set at the top of the file |
| [Community badge with Byte](badge) | `node badge/byte.mjs` | A PNG with a clear background, for sharing, stickers and patches. Delete `badge/byte.png` first to draw Byte again after changing him |
| [Robot clips](clips) | `node clips/build.mjs` | The silent films in `public/film` and their stills. Add a clip's name to make only that one, or `brochure` for the brochure's two robot pictures |
| [Sponsor video](video) | `node video/build.mjs` | Wide MP4. Add `tall` for Reels and Shorts |

- The logo alone is in [`brochure/logo`](brochure/logo), and with DSCS below or beside it in [`logo-new`](logo-new). Both come
  in black and white, as SVG and PNG. `node logo-new/build.mjs` makes them.
- The sponsor video still has the first logo. That logo is kept in `video/mark.ts`, and the clips it is cut from in
  `video/film`, so it stays the same if you build it again.
- Set the event's name and date in `idcard/build.mjs` before printing ID cards. Until then they say "Event pass".
- For member cards, list everyone in `idcard/members/list.csv` and put their photos in the same folder. It stays out of Git,
  because it holds people's details.
- The video also needs Python with `numpy` and `scipy`, for the music. MP4 files in `video` stay out of Git.

## What is where

```
src/app          one folder per page
src/components   parts of the pages
src/content      the text and lists you edit
src/three        the 3D: robot, fingerprint lines, lighting, camera
src/lib          the logo, and the footer's film
public           films, still images and prepared photos
scripts          photo and still image tools
brochure  clips  idcard  logo-new  magazine  playbook  polo  stickers  video     print and video, see above
```

## How the 3D works

One canvas sits behind the text on every page and never unmounts. Pages place an empty box in their layout, and
the 3D appears wherever that box is. The robot is called Byte.

| File | What it does |
| --- | --- |
| `src/components/Slot.tsx` | The empty box. Its `config` sets the shape, Byte's pose and the lighting tone |
| `src/three/Director.tsx` | Follows the boxes and blends between them on scroll and navigation |
| `src/three/Ridges.tsx`, `forms.ts` | The fingerprint lines and every shape they can take. To add one, add a function to `forms` |
| `src/three/symbols.ts` | The six pillars' symbols: padlock, keys, shield, code, chain and chart, drawn as outlines |
| `src/three/Byte.tsx` | The robot, built in code. Poses are in `POSES`, and `HOOD` sets how often the hood moves |
| `src/three/Hoodie.tsx`, `hood.ts` | The hoodie with its printed logo, and the folding hood |
| `src/three/Constellation.tsx`, `sky.ts` | The team page: its motion, and the layout of its cards |
| `src/lib/mark.ts` | Draws the logo and its DSCS lettering, for the site, the 3D and everything in print |

<details>
<summary><b>Opening film, footer film, page films and the hidden hacker</b></summary>

- **Opening film, "One touch".** Timing is in `src/three/opening.ts`, the camera's path in `flight.ts`, the finger,
  print, canyons and lights in `Press.tsx`, and the words in `src/components/Intro.tsx`. It plays once per browser;
  the footer has a replay link.
- **Turning Byte.** Visitors can drag it round on every page, and the hint for it on the home page is also a button
  (`src/components/MeetByte.tsx`). How far it spins and how long it stays turned are in `src/three/turn.ts`. The name on
  its back is `BYTE` in `Hoodie.tsx`.
- **The logo leaving the hoodie.** This is in `src/three/print.ts`. A scene with `worn: "release"` lets the logo out
  as the visitor scrolls, and `worn: "return"` takes it back. `hold` keeps that section in place meanwhile; set the
  same number on the slot's `config` and on its `Band`.
- **Page films.** `src/components/Film.tsx` plays the silent films behind the About and Community headlines and the
  home page's pillars. `clips/scene.tsx` holds the scenes, and what the robot types is `TEXT` in it. `clips/build.mjs`
  lists the commands. To use your own footage, replace a file in `public/film` and the `.webp` still beside it. The
  About film needs four shots of 3 seconds, one for each last word of the headline. Phones, data saver and reduced
  motion get the still, except in the showcase, where phones play clips too.
- **Menu.** It shows a film for the page you point at. `previews` at the top of `src/components/Header.tsx` says which
  film goes with which page.
- **Footer film.** It plays on the home page only. Timing and camera are at the top of `src/components/SignOff.tsx`. The pages that flip past are in
  `src/lib/pages.ts`, the letters in `letters.ts` and the 3D in `block.ts`. The logo that draws itself beside it is
  `src/components/Signature.tsx`, timed in `globals.css`. Once the latest event has photos, they replace the stills of
  Byte. It plays once per visit to the page. **Leave the grey veil over the fast part as it is: it stops the film
  from flashing.**
- **Hacker.** `src/three/hacker.ts` draws the hooded hacker on the 404 page, whose eyes follow the visitor. Clicking on
  Byte makes the same face break through the visor for a moment (`SHOWN` is how long). It also does so by itself
  every few seconds, set by `AGAIN` in the same file. The visor's version is in `faceMaterial` in `Byte.tsx`; change
  both together.

</details>

### After changing how something looks

- **Still images.** Each page shows a still of its 3D first, then swaps to the live version. After changing the logo,
  Byte, the lighting or a page's opening scene, run `npm run stills`, or the swap will jump. Instructions are at
  the top of [`scripts/stills.mjs`](scripts/stills.mjs).
- **Favicon.** `src/app/icon.svg` is a fixed copy of the logo. Replace it by hand if the logo changes.

### Accessibility and speed

Rendering stops when no 3D is on screen. Reduced-motion settings are respected, and browsers without WebGL keep the
still images.
