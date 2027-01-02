import type { FormName } from "@/three/forms";
import photos from "./photos.json";

/**
 * Everything the committee is likely to change lives in this file.
 * Empty lists and blank strings are handled by the pages: they show a plain
 * "nothing yet" message, so never fill them with placeholder data.
 */

export const site = {
  name: "DSCS",
  fullName: "Department Society of Cyber Security",
  campus: "VIT Chennai",
  school: "School of Computer Science and Engineering (SCOPE)",
  address: "Vellore Institute of Technology, Vandalur-Kelambakkam Road, Chennai, Tamil Nadu 600127",
  /** Official society email. The contact form stays closed until this is set. */
  email: "dscs.vitc@gmail.com",
  /** e.g. { label: "LinkedIn", href: "https://..." } */
  social: [] as { label: string; href: string }[],
};

export type SocietyEvent = {
  title: string;
  /** ISO date and time with offset, e.g. "2027-01-20T14:00:00+05:30" */
  start: string;
  venue: string;
  text: string;
  eligibility: string;
  registration?: { status: "open" | "closed" | "soon"; href?: string };
  report?: string;
  /** A short film of the event, shown once it is over: a file in public/recaps, written as "/recaps/name.mp4". */
  recap?: string;
};
/**
 * While this list is empty the Events page and every link to it stay off the site.
 * Adding the first event brings them back.
 */
export const events: SocietyEvent[] = [];
export const hasEvents = events.length > 0;

/**
 * Planned work that is not public yet. While this is false, the page, its links and
 * every mention of it stay off the site. Set it to true when it is ready to announce.
 */
export const show: { initiatives: boolean } = {
  initiatives: false,
};

export type Showcase = {
  /** Also the folder name: photos and short clips go in photos/<slug>, then run `npm run photos`. */
  slug: string;
  title: string;
  text: string;
  /** As it should read, e.g. "14 November 2026" */
  date?: string;
  venue?: string;
  /** Short facts under the photos, e.g. ["Took part", "120 students"] */
  facts?: [string, string][];
  /** Photo file name without its ending, then the caption, e.g. { "01": "Opening session" } */
  captions?: Record<string, string>;
};
/** Things DSCS has already run, newest first. */
export const showcase: Showcase[] = [
  {
    slug: "guide-to-flag",
    title: "Guide to Flag",
    text: "A capture the flag is a set of security puzzles, each one hiding a flag. In ours, nobody had to find them alone.",
    date: "7 October 2026",
    venue: "AB3 511, VIT Chennai",
    facts: [
      ["Made for", "Beginners, out to capture their very first flag"],
      ["Format", "A hands-on walkthrough of the essential tools"],
      ["Time", "11:40 AM to 1:20 PM"],
    ],
    captions: {
      "01": "A full lab, and plenty to think about",
      "02": "Guide to Flag, open across the lab",
      "03": "Solving side by side",
      "04": "At the front of the lab",
      "05": "Working through a challenge on the big screen",
      "06": "On the screen: “The answer lies in plain sight”",
      "07": "The lab from the back row",
      "08": "A hand goes up",
      "09": "A photo together",
    },
  },
];

/** A clip has a `video`; its `src` is the still shown before it plays. */
type Photo = { id: string; src: string; width: number; height: number; video?: string };
const photosOf = (slug: string) => (photos as Record<string, Photo[]>)[slug] ?? [];
export const hasShowcase = showcase.length > 0;

/** Until an event has photos, its frames hold fingerprints and films of Byte, and the page says photos are coming. */
export function framesOf(event: Showcase) {
  const real = photosOf(event.slug);
  if (real.length) return { real: true, frames: real.map((photo) => ({ ...photo, caption: event.captions?.[photo.id] })) };
  const blanks: [number, number, string?][] = [[3, 2], [3, 2, "typing"], [2, 3], [3, 2, "together"], [3, 2, "bump"], [2, 3]];
  return {
    real: false,
    frames: blanks.map(([width, height, film], i) => ({ id: `blank-${i}`, src: undefined, width, height, caption: undefined, video: film && `/film/${film}.mp4` })),
  };
}

export type Writeup = {
  /** Its address, and the name of its file: src/content/writeups/<slug>.mdx */
  slug: string;
  title: string;
  text: string;
  /** Where to try the challenge, e.g. { label: "Open the room", href: "https://..." } */
  room?: { label: string; href: string };
  /** e.g. "Web security" */
  topic?: string;
  /** e.g. "Beginner" */
  level?: string;
  author?: string;
  /** As it should read, e.g. "4 January 2027" */
  published?: string;
  /** While true, the page says the walkthrough is still being written. */
  soon?: boolean;
};
/**
 * Solved challenges, newest first. While this list is empty the page and its links stay off the site.
 * Only add a write-up once the challenge has closed and its organisers allow it.
 */
export const writeups: Writeup[] = [
  {
    slug: "guide-to-flag",
    title: "Guide to Flag",
    text: "The capture the flag DSCS ran on TryHackMe, solved one task at a time.",
    room: { label: "Open the room on TryHackMe", href: "https://tryhackme.com/jr/guidetoflag" },
  },
];
export const hasWriteups = writeups.length > 0;

export type Issue = {
  /** e.g. "Vol. 01" */
  volume: string;
  title: string;
  text: string;
  /** As it should read, e.g. "January 2027" */
  published?: string;
  /** The finished PDF in public/magazine, written as "/magazine/name.pdf". Until it is set, the page says the issue is in the making. */
  file?: string;
};
export const magazine = {
  name: "The Cyber Review",
  text: "The DSCS magazine: what happened in cybersecurity, who it affected and what there is to learn from it.",
};
/** Newest first. While this list is empty the page and its links stay off the site. */
export const issues: Issue[] = [
  {
    volume: "Vol. 01",
    title: "Annual edition 2026",
    text: "The incidents, arrests and research that made the year, in India and around the world.",
  },
];
export const hasMagazine = issues.length > 0;

export const nav = [
  { href: "/", label: "Home", note: "The society's identity and introduction" },
  { href: "/about", label: "About DSCS", note: "Mission, vision and objectives" },
  { href: "/team", label: "Our Team", note: "Faculty and student leadership" },
  ...(show.initiatives ? [{ href: "/initiatives", label: "Initiatives", note: "Technical activities and programmes" }] : []),
  ...(hasEvents ? [{ href: "/events", label: "Events", note: "Upcoming and previous events" }] : []),
  ...(hasShowcase ? [{ href: "/showcase", label: "Showcase", note: "Events we have run" }] : []),
  ...(hasWriteups ? [{ href: "/writeups", label: "Write-ups", note: "Challenges solved, step by step" }] : []),
  ...(hasMagazine ? [{ href: "/magazine", label: "Magazine", note: `${magazine.name}, by DSCS` }] : []),
  { href: "/resources", label: "Resources", note: "Knowledge and research repository" },
  { href: "/community", label: "Community", note: "Membership and student achievements" },
  { href: "/contact", label: "Contact", note: "Collaborations and enquiries" },
];

/** `film` is the loop behind each one, a file in public/film. */
export const pillars: { title: string; text: string; form: FormName; film: string }[] = [
  {
    title: "Academic foundation",
    text: "Cybersecurity learning that follows the curriculum, each layer resting on the one before it.",
    form: "padlock",
    film: "typing",
  },
  {
    title: "Faculty partnership",
    text: "Mentorship and academic guidance, with faculty and students working on the same problems.",
    form: "keys",
    film: "together",
  },
  {
    title: "Build and defend",
    text: "Secure software development. Members learn to write the system and to protect it.",
    form: "shield",
    film: "code",
  },
  {
    title: "Programme focused",
    text: "Learning across academic years, so there is a next step whichever year you are in.",
    form: "code",
    film: "people",
  },
  {
    title: "Continuity",
    text: "Leadership and knowledge are handed over, so each committee starts where the last one finished.",
    form: "chain",
    film: "bump",
  },
  {
    title: "Measurable outcomes",
    text: "Projects, research and achievements that can be pointed to, not just hours attended.",
    form: "growth",
    film: "cheer",
  },
];

export const initiatives: { id: string; title: string; short: string; text: string; covers: string[]; form: FormName }[] = [
  {
    id: "workshops",
    title: "Hands-on Workshop Series",
    short: "Learn a technique, then use it the same day.",
    text: "Practical sessions on applied security skills. Topics, schedules, speakers and session material are published here for each workshop.",
    covers: ["Topics and schedule", "Speakers", "Session material"],
    form: "strata",
  },
  {
    id: "blue-team-day",
    title: "Blue Team Day",
    short: "Run a security operations centre for a day.",
    text: "A simulated security operations centre. Teams watch the alerts, work out what is happening and respond to the incident.",
    covers: ["SOC simulation", "Incident response", "Debrief"],
    form: "shield",
  },
  {
    id: "code-review-clinic",
    title: "Secure Code Review Clinic",
    short: "Bring code. Leave knowing what is wrong with it.",
    text: "Members read real code together, find the vulnerabilities and work through how to fix them properly.",
    covers: ["Vulnerability analysis", "Remediation", "Peer review"],
    form: "busFixed",
  },
  {
    id: "talks",
    title: "Industry and Alumni Talks",
    short: "Hear from people who do this for a living.",
    text: "Sessions with practitioners and alumni on what security work looks like after graduation.",
    covers: ["Speakers", "Sessions", "Recordings"],
    form: "signal",
  },
  {
    id: "open-source-sprint",
    title: "Open-Source Security Sprint",
    short: "Make a security tool better, in public.",
    text: "A focused stretch of contributing to open-source security projects, with mentors helping first-time contributors.",
    covers: ["Projects", "Contributions", "Mentorship"],
    form: "helix",
  },
  {
    id: "awareness-month",
    title: "Cyber Awareness Month",
    short: "Security for everyone on campus, not just us.",
    text: "Campaigns and material that help the whole campus recognise common threats and avoid them.",
    covers: ["Campaigns", "Awareness material"],
    form: "orbit",
  },
];

export const objectives = [
  ["Build awareness", "Make cybersecurity understood across the campus."],
  ["Develop applied skills", "Turn theory into technique through practice."],
  ["Promote secure development", "Treat security as part of writing software."],
  ["Encourage mentorship", "Connect juniors with seniors and faculty."],
  ["Connect with industry", "Work with practitioners and researchers."],
  ["Showcase talent", "Give student work a place to be seen."],
  ["Contribute to open source", "Improve the tools everyone relies on."],
  ["Practise ethically", "Hold every activity to ethical security standards."],
];

export type Person = {
  role: string;
  name?: string;
  photo?: string;
  batch?: string;
  bio?: string;
  /** What the role is responsible for. Shown even before a name is announced. */
  duty?: string;
  links?: { label: string; href: string }[];
};

/**
 * Newest committee first. Add a new entry each year; earlier ones stay browsable.
 * Everyone listed becomes a point in the team page's fingerprint and a card in its
 * constellation. Put photos in public/people and use "/people/name.jpg".
 */
/** From the top of the hierarchy down. The people in a level are shown side by side, in this order. */
export type Level = { title: string; people: Person[] };
export const committees: { year: string; levels: Level[] }[] = [
  {
    year: "Current committee",
    levels: [
      {
        title: "Dean",
        people: [{ role: "Dean, SCOPE", duty: "Oversees the society on behalf of the school." }],
      },
      {
        title: "Faculty",
        people: [
          { role: "Faculty Coordinator", duty: "Guides activities and mentors the committee." },
          { role: "Faculty Coordinator", duty: "Guides activities and mentors the committee." },
          { role: "Mentor Faculty", duty: "Mentors members alongside the coordinators." },
        ],
      },
      {
        title: "Founders",
        people: [
          { role: "Founder, President", duty: "Leads the society and its committee." },
          { role: "Founder, Vice President", duty: "Leads the society alongside the President." },
        ],
      },
      {
        title: "Department leads",
        people: [
          { role: "Technical Lead", duty: "Leads technical learning, secure development and research." },
          { role: "Event Management Lead", duty: "Leads scheduling, logistics, permissions and event days." },
          { role: "Outreach Lead", duty: "Leads industry connections, alumni engagement, sponsorships and social media." },
        ],
      },
    ],
  },
];

export const teams = [
  {
    name: "Technical Team",
    text: "Leads technical learning, secure development and research.",
  },
  {
    name: "Event Management Team",
    text: "Handles scheduling, logistics, permissions and everything that happens on the day.",
  },
  {
    name: "Outreach Team",
    text: "Looks after industry connections, alumni engagement, sponsorships and social media.",
  },
];

export type Resource = { title: string; author: string; category: string; published: string; href: string };
export const resources: Resource[] = [];
export const resourceCategories = [
  "Web security",
  "Network security",
  "Cloud security",
  "Digital forensics",
  "Security operations",
  "Secure development",
  "Cryptography",
  "Reverse engineering",
  "CTF write-ups",
  "Research publications",
];

export type Highlight = { title: string; kind: string; text: string; href?: string };
/** Only add work that has been verified by the committee. */
export const highlights: Highlight[] = [];

export type Partner = {
  name: string;
  /** File in public/partners, written as "/partners/name.svg". Without one, the name is set in type. */
  logo?: string;
  href?: string;
  /** Which row they glide in. */
  kind: "community" | "sponsor";
};
/**
 * Community partners and sponsors, each kind in its own moving row, shown under
 * the hero on the home page, and above the footer on the others. Only add organisations that have agreed to be listed.
 */
export const partners: Partner[] = [
  { name: "GAMKERS", href: "https://gamkers.in/", kind: "community" },
  { name: "010 Editor", logo: "/partners/010-editor.png", href: "https://www.sweetscape.com/010editor/", kind: "sponsor" },
  { name: "Vulners", logo: "/partners/vulners.png", href: "https://vulners.com/", kind: "sponsor" },
];
/** What the strip says while the list above is empty. */
export const invitations = ["Sponsor DSCS", "Speak to our members", "Collaborate on a project"];
