/**
 * Make with Makey — the online build sprint before Maker Faire Kochi.
 * The public schedule and rules come from here (brief: "Make with Make: Online
 * Build Sprint", renamed by the owner). Instants are explicit IST (+05:30), so
 * no deadline ever depends on the visitor's or the server's time zone.
 *
 * The Faire's own dates are NOT here: they come from `EVENT` in useCountdown.ts
 * (the brief said 6–7 Feb; the owner confirmed the site's 5–6 Feb).
 */

export const SPRINT_NAME = 'Make with Makey'

const ist = (s: string) => new Date(`${s}+05:30`)

export const REGISTRATION_OPENS = ist('2026-11-20T00:00:00')
// Deadlines are exclusive, at the end of the published 23:59 minute.
export const FINAL_DEADLINE = ist('2027-01-04T00:00:00')
export const JUDGING_ENDS = ist('2027-01-18T00:00:00')
export const WINNERS_ANNOUNCED = ist('2027-01-18T00:00:00')

export type WeekId = 0 | 1 | 2 | 3 | 4

export interface Week {
  id: WeekId
  slug: string
  title: string
  short: string
  opens: Date
  /** Exclusive end of the on-time window. Week 0 has no on-time window. */
  onTimeEnds: Date | null
  /** Human labels, kept beside the instants so the two never drift apart. */
  opensLabel: string
  onTimeLabel: string | null
}

export const WEEKS: readonly Week[] = [
  {
    id: 0,
    slug: 'hello-maker',
    title: 'Hello Maker',
    short: 'Warm-up',
    opens: ist('2026-11-28T00:00:00'),
    onTimeEnds: null,
    opensLabel: 'Sat 28 Nov',
    onTimeLabel: null,
  },
  {
    id: 1,
    slug: 'capture-the-conversation',
    title: 'Capture the conversation',
    short: 'Conversations',
    opens: ist('2026-12-01T00:00:00'),
    onTimeEnds: ist('2026-12-08T00:00:00'),
    opensLabel: 'Tue 1 Dec',
    onTimeLabel: 'Mon 7 Dec, 23:59 IST',
  },
  {
    id: 2,
    slug: 'breathe-easy',
    title: 'Breathe easy',
    short: 'Air quality',
    opens: ist('2026-12-08T00:00:00'),
    onTimeEnds: ist('2026-12-15T00:00:00'),
    opensLabel: 'Tue 8 Dec',
    onTimeLabel: 'Mon 14 Dec, 23:59 IST',
  },
  {
    id: 3,
    slug: 'desk-buddy',
    title: 'Build a desk buddy',
    short: 'Desk buddy',
    opens: ist('2026-12-15T00:00:00'),
    onTimeEnds: ist('2026-12-22T00:00:00'),
    opensLabel: 'Tue 15 Dec',
    onTimeLabel: 'Mon 21 Dec, 23:59 IST',
  },
  {
    id: 4,
    slug: 'know-your-neighbours',
    title: 'Know your neighbours',
    short: 'Plants and birds',
    opens: ist('2026-12-22T00:00:00'),
    onTimeEnds: ist('2026-12-29T00:00:00'),
    opensLabel: 'Tue 22 Dec',
    onTimeLabel: 'Mon 28 Dec, 23:59 IST',
  },
]

/** The timeline as the brief draws it, in order. */
export const TIMELINE = [
  { label: 'Registration open', when: '20 Nov to 3 Jan' },
  { label: 'Kick-off and Week 0', when: 'Sat 28 Nov' },
  { label: 'Week 1: Conversations', when: '1 to 7 Dec' },
  { label: 'Week 2: Air quality', when: '8 to 14 Dec' },
  { label: 'Week 3: Desk buddy', when: '15 to 21 Dec' },
  { label: 'Week 4: Plants and birds', when: '22 to 28 Dec' },
  { label: 'Catch-up, final deadline', when: '29 Dec to 3 Jan' },
  { label: 'Review and judging', when: '4 to 17 Jan' },
  { label: 'Winners announced', when: '18 Jan' },
] as const

export const HACKTOBERFEST = [
  { row: 'Window', theirs: 'Register 15 Sep to 31 Oct; contributions 1 to 31 Oct', ours: 'Register from 20 November; builds 1 December to 3 January' },
  { row: 'Unit of work', theirs: 'A pull request to an opted-in open-source repo', ours: 'A documented build for one of the four challenges' },
  { row: 'Finish line', theirs: '6 accepted pull requests', ours: '4 accepted builds, one per challenge' },
  { row: 'What counts', theirs: 'Only work a maintainer accepts', ours: 'Only builds our reviewers accept against the documentation checklist' },
  { row: 'Quality control', theirs: 'Maintainers label spam or invalid entries', ours: 'Reviewers can mark an entry needs changes or not accepted' },
  { row: 'Rewards', theirs: 'A digital badge that levels up with each accepted PR', ours: 'A badge that levels up per build, stickers, and a Maker Faire showcase spot' },
] as const

export const STEPS = [
  { title: 'Register', text: 'Sign in, then share your name, designation, city, district and where you will build. You get a starter badge.' },
  { title: 'Build', text: 'One challenge drops every Tuesday. Build a finished product people can actually use, not a breadboard demo.' },
  { title: 'Document', text: 'A public project page a stranger could follow to rebuild it: a GitHub repo whose README follows the template.' },
  { title: 'Submit', text: 'Submit your build here and invite any teammates by their passport handles. A reviewer answers within 72 hours.' },
] as const

export const SOFTWARE_CHECKLIST = [
  { id: 'header', section: 'Header', needs: 'Project name and challenge week. A project alias is fine. Team names and city are optional.' },
  { id: 'problem', section: 'The problem', needs: "2 to 3 sentences in your own words: who it's for and why it matters" },
  { id: 'demo', section: 'Demo', needs: 'A 60 to 120 second video of it working, plus at least 3 photos: the finished build, work in progress, the insides' },
  { id: 'how_it_works', section: 'How it works', needs: 'A block diagram or sketch of the parts and how they connect' },
  { id: 'bom', section: 'Bill of materials', needs: 'Every part with quantity, cost in ₹ and where to buy it; the total cost' },
  { id: 'build_steps', section: 'Build steps', needs: 'Numbered steps with photos, detailed enough to reproduce' },
  { id: 'code_and_files', section: 'Code and files', needs: 'Source code and applicable design files under an open licence' },
  { id: 'proof_it_works', section: 'Proof it works', needs: 'Evidence that your build meets the challenge brief. Keep reviewer-only proof videos out of the public repo.' },
  { id: 'what_we_learned', section: 'What we learned', needs: "What broke, what you'd change, what's next" },
  { id: 'credits_and_ai', section: 'Credits and AI use', needs: 'Libraries, tutorials and people you built on; which AI tools you used and for what' },
] as const

export const HARDWARE_CHECKLIST = [
  { id: 'hw_design_files', section: 'Design files', needs: 'CAD/enclosure files (STL/STEP) and PCB files (KiCad or Gerbers) in /hardware', allowNA: true },
  { id: 'hw_schematic', section: 'Schematic', needs: 'Schematic or wiring diagram in /hardware', allowNA: true },
  { id: 'hw_bom', section: 'Hardware BOM', needs: 'BOM with quantities, ₹ cost and sources as bom.csv or BOM.md', allowNA: false },
  { id: 'hw_photos', section: 'Build photos', needs: 'Build photos in /media and in the README', allowNA: false },
] as const

export const DOC_CHECKLIST = [...SOFTWARE_CHECKLIST, ...HARDWARE_CHECKLIST] as const

export const README_SKELETON = `# <Project name>
Challenge: Week <n>
Team: <names, optional> · City: <city, optional>

A project alias is fine. You may omit identifying details, including
those of minors or teammates who did not consent.

## The problem
## Demo (video link + photos)
## How it works (diagram)
## Bill of materials (part | qty | ₹ | link)
## Build steps
## Code and files
## Proof it works (keep reviewer-only proof video out of this repo)
## What we learned
## Credits and AI use`

export const LICENCES = {
  code: 'MIT or Apache-2.0',
  hardware: 'CERN-OHL-P or CC BY-SA 4.0',
} as const

export const REPO_LAYOUT = `README.md
/firmware or /software
/hardware (cad/, pcb/, schematic.pdf)
bom.csv
/media (build photos)
LICENSE
LICENSES/ (hardware: ${LICENCES.hardware})`

export const REWARDS = [
  { milestone: 'Register', reward: 'Digital starter badge' },
  { milestone: 'Week 0 warm-up submitted', reward: 'Badge levels up to Hello Maker' },
  { milestone: 'Each on-time build', reward: "That week's sticker (four designs, one per challenge)" },
  { milestone: '1 accepted build', reward: 'Badge levels up' },
  { milestone: '2 accepted builds', reward: 'Make with Makey sticker pack' },
  { milestone: '4 accepted builds (Finisher)', reward: 'Finisher badge, name on the Finishers wall, a Maker Faire Kochi pass, and a demo spot in the Make with Makey zone' },
] as const

export const AWARDS = [
  { title: 'Best build', text: 'For each of the four challenges: a showcase table at Maker Faire Kochi and a prize.' },
  { title: 'Best documentation', text: 'The entry that is easiest to rebuild.' },
  { title: 'Community choice', text: 'Chosen by the community at Maker Faire Kochi.' },
  { title: 'Best first-time maker', text: 'For someone building their first project.' },
] as const

export const RUBRIC = [
  { criterion: 'Works and meets the brief', weight: 25 },
  { criterion: 'Completeness: a finished product someone can install and use', weight: 25 },
  { criterion: 'Documentation and reproducibility', weight: 20 },
  { criterion: 'Usefulness and local impact', weight: 20 },
  { criterion: 'Creativity', weight: 10 },
] as const

export const REMIX_BONUS = 10

export const BUILD_DAYS = [
  { date: 'Sat 28 Nov', iso: '2026-11-28', event: 'Kick-off and Week 0', what: 'The Week 0 warm-up, plus ESP32 and sensor basics, a 3D-printing intro and how to document a build with the template' },
  { date: 'Sat 5 Dec', iso: '2026-12-05', event: 'Build day', what: 'Week 1, Capture the conversation; mentors on hand' },
  { date: 'Sat 12 Dec', iso: '2026-12-12', event: 'Build day', what: 'Week 2, Air quality; sensors available to borrow and test' },
  { date: 'Sat 19 Dec', iso: '2026-12-19', event: 'Build day', what: 'Week 3, Desk buddy; enclosure printing and fabrication' },
  { date: 'Sat 26 Dec', iso: '2026-12-26', event: 'No build day', what: 'Week 4 runs online over Christmas' },
  { date: 'Sat 2 Jan', iso: '2027-01-02', event: 'Documentation sprint and demo evening', what: 'Help finishing write-ups before the final deadline; quick demos' },
] as const

export const WEEKLY_RHYTHM = [
  { day: 'Tuesday', text: 'Challenge drop, with a live session explaining the brief.' },
  { day: 'Thursday', text: 'Spotlight on the best work in progress shared in the community chat.' },
  { day: 'Saturday', text: 'Build days in Kochi and Calicut.' },
  { day: 'Monday', text: 'On-time deadline; recap of accepted builds and the leaderboard.' },
] as const

export const RULES = [
  'Anyone can enter, from anywhere. Teams of up to 4; a person can be on one team per challenge.',
  'One entry per team per challenge.',
  'Build it during the sprint. Reusing your own earlier code or parts is fine if you say so.',
  'AI tools are allowed, as long as you disclose them in the write-up.',
  'Everything for your build lives in its public GitHub repository: the README written to the documentation checklist, code, and for hardware the design files, schematic, BOM and photos. Submissions link the repo. Keep reviewer-only proof video out of the public repository.',
  "Under-18s need a parent or guardian's consent to take part and claim rewards.",
  'Copied or spam entries are marked not accepted. Two of them disqualify the participant.',
  'On time means submitted within its challenge week, by Monday 23:59 IST after the drop. Every challenge stays open until Sunday 3 January 2027, 23:59 IST.',
  'Every submission gets a pass or needs changes decision within 72 hours. You can fix and resubmit as often as you like before the final deadline.',
] as const

export const GUIDELINES = [
  {
    title: 'Be a good neighbour',
    points: [
      'Be kind in the chat, at build days and in issue comments. No harassment, no put-downs of first builds.',
      'Credit the libraries, tutorials and people you built on. Help someone who is stuck.',
    ],
  },
  {
    title: 'Ask before you record',
    points: [
      'Make sure everyone knows when a recording is in progress and agrees to it.',
      'Do not publish anyone\'s voice, face or words without their consent.',
    ],
  },
  {
    title: 'Build safely',
    points: [
      'Keep mains wiring enclosed and fused; if you are not sure, use a certified adapter.',
      'Li-ion cells need a proper charger and protection circuit. Never leave a charging pack unattended.',
      'Outdoor monitors: mount them securely, out of reach of traffic, with the owner\'s permission for the spot.',
      'At build days, wear eye protection when soldering or cutting, and ask a mentor before using a tool you have not used before.',
    ],
  },
  {
    title: 'Your own work, honestly told',
    points: [
      'Build it during the sprint. Reuse is fine when the write-up says what was reused.',
      'Say which AI tools you used and for what. Undisclosed use, copied entries and spam are not accepted.',
    ],
  },
  {
    title: 'Videos and photos',
    points: [
      'The demo video is 60 to 120 seconds and shows the build working, not slides.',
      'When proof uploads are enabled, you can attach an MP4, WebM or MOV up to 500 MB.',
      'Keep faces and voices of people who have not agreed out of the frame.',
    ],
  },
  {
    title: 'Open by default',
    points: [
      `Code under ${LICENCES.code}; hardware and design files under ${LICENCES.hardware}.`,
      'Write-ups can be in English or Malayalam.',
    ],
  },
  {
    title: 'Your data',
    points: [
      'We keep your registration and submissions to run the sprint and hand out rewards, and we do not sell or share them.',
      'Uploaded proof videos are private to the review team. Your build is featured at Maker Faire only if you give permission.',
      'Under-18s take part with a parent or guardian\'s consent.',
    ],
  },
] as const

export const HOST_KIT =
  'Colleges and partner spaces can run their own build days with a host kit: the challenge briefs, slides, the documentation checklist and a sign-up link. Each hosted session sends people to the same online submission flow.'

export const PROOF_VIDEO = {
  maxBytes: 500 * 1024 * 1024,
  types: { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' } as Record<string, string>,
} as const

/** A week is open for submissions from its drop until the final deadline. */
export function weekIsOpen(week: Week, now: Date): boolean {
  return now >= week.opens && now < FINAL_DEADLINE
}

export function registrationIsOpen(now: Date): boolean {
  return now >= REGISTRATION_OPENS && now < FINAL_DEADLINE
}

export function isOnTime(week: Week, at: Date): boolean {
  return week.onTimeEnds !== null && at >= week.opens && at < week.onTimeEnds
}

export type Phase =
  | { kind: 'before'; next: Week }
  | { kind: 'week'; week: Week; next: Week | null }
  | { kind: 'catchup' }
  | { kind: 'judging' }
  | { kind: 'announced' }

/** Where the sprint is at `now`. The latest dropped challenge is "the week". */
export function currentPhase(now: Date): Phase {
  if (now < WEEKS[0]!.opens) return { kind: 'before', next: WEEKS[0]! }
  if (now >= FINAL_DEADLINE) return now >= WINNERS_ANNOUNCED ? { kind: 'announced' } : { kind: 'judging' }
  const i = WEEKS.findLastIndex((w) => now >= w.opens)
  const week = WEEKS[i]!
  if (week.onTimeEnds && now >= week.onTimeEnds && i === WEEKS.length - 1) return { kind: 'catchup' }
  return { kind: 'week', week, next: WEEKS[i + 1] ?? null }
}
