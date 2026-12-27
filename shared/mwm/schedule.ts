/**
 * Make with Makey — the online build sprint before Maker Faire Kochi.
 * The sprint brief owns this schedule. The Faire dates come from EVENT in useCountdown.ts.
 */

export const SPRINT_NAME = 'Make with Makey'
export const REVIEW_HOURS = 48
export const MAX_TEAM_SIZE = 2

const ist = (s: string) => new Date(s + '+05:30')
const istDayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short',
})

export const istDay = (date: Date) => istDayFormatter.format(date).replace(',', '')
export const REGISTRATION_OPENS = ist('2026-11-20T00:00:00')

export type WeekId = 0 | 1 | 2 | 3 | 4
export const WEEK_IDS: readonly WeekId[] = [0, 1, 2, 3, 4]

/** The Maker Corners build day that goes with a week. `date` is an IST day, "2026-12-26". */
export interface BuildDay { date: string, event: string, what: string }

/** A week as JSON. `opens` is an ISO instant; null when it is not scheduled, or when the public may not know it yet. */
export interface WeekInfo {
  id: WeekId
  title: string
  short: string
  opens: string | null
  build: BuildDay | null
}
export interface Week extends Omit<WeekInfo, 'opens'> {
  slug: string
  opens: Date | null
  opensLabel: string
}
export interface SprintInfo { weeks: readonly WeekInfo[], deadline: string }
export interface Sprint { weeks: readonly Week[], deadline: Date }

/** All anyone outside the organizing team sees of a week before it opens: no name, no date, no build day. */
export const SEALED = 'To be revealed'

const slugify = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function toWeek({ id, title, short, opens, build }: WeekInfo): Week {
  const date = opens ? new Date(opens) : null
  return { id, slug: slugify(title), title, short, build, opens: date, opensLabel: date ? istDay(date) : SEALED }
}
export const toSprint = ({ weeks, deadline }: SprintInfo): Sprint => ({ weeks: weeks.map(toWeek), deadline: new Date(deadline) })

export const isRevealed = (week: Week, now: Date) => week.opens !== null && now >= week.opens
/** The public view of the schedule at `now`. Everything that leaves the server goes through this. */
export const publicSprint = ({ weeks, deadline }: Sprint, now: Date): SprintInfo => ({
  deadline: deadline.toISOString(),
  weeks: weeks.map((week) => isRevealed(week, now)
    ? { id: week.id, title: week.title, short: week.short, opens: week.opens!.toISOString(), build: week.build }
    : { id: week.id, title: SEALED, short: SEALED, opens: null, build: null }),
})

/**
 * The live schedule is in D1 (`mwm_challenges`, `mwm_sprint`), edited at /admin/challenges. Pages read it with
 * `useMwmSprint()`, the server with `readMwmSprint()`. This copy is what a page shows if D1 cannot be read.
 * THIS REPOSITORY IS PUBLIC: only what has already been announced goes here. Never an unopened week.
 */
const sealed = (id: WeekId): WeekInfo => ({ id, title: SEALED, short: SEALED, opens: null, build: null })
export const DEFAULT_SPRINT: Sprint = toSprint({
  deadline: ist('2027-01-21T00:00:00').toISOString(),
  weeks: [
    { id: 0, title: 'Hello Maker', short: 'Warm-up', opens: ist('2026-12-14T00:00:00').toISOString(),
      build: { date: '2026-12-14', event: 'Kick-off and Week 0', what: 'Hello Maker warm-up, ESP32 and sensor basics, 3D printing, open-source contributions, project documentation and an introduction to makerspaces' } },
    { id: 1, title: 'Capture the conversation', short: 'Conversations', opens: ist('2026-12-21T00:00:00').toISOString(),
      build: { date: '2026-12-26', event: 'Capture the conversation', what: 'Week 1 build day, with mentors on hand' } },
    sealed(2), sealed(3), sealed(4),
  ],
})

/** The deadline is an instant (midnight); the last whole minute before it is what people are told. */
export const finalMinute = ({ deadline }: Sprint) => new Date(deadline.getTime() - 60_000)
export const finalLabel = (sprint: Sprint) => istDay(finalMinute(sprint)) + ', 23:59 IST'

/** "2026-12-21": the IST day of an instant, as `<input type="date">` wants it. */
export const istDate = (at: Date) => new Date(at.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10)
/** "2026-12-21T18:30": the IST wall clock of an instant, for `<input type="datetime-local">`. */
export const istLocal = (at: Date) => new Date(at.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16)
export const istInstant = (local: string) => ist(`${local}:00`)
export const istMidnight = (date: string) => ist(`${date}T00:00:00`)
/** Submissions run through this whole day. */
export const deadlineInstant = (date: string) => new Date(istMidnight(date).getTime() + 86_400_000)
export const deadlineDate = (deadline: Date) => istDate(new Date(deadline.getTime() - 1))

const format = (at: Date | null, options: Intl.DateTimeFormatOptions) =>
  at ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...options }).format(at) : SEALED
/** "21 December 2026 to 20 January 2027" */
export function sprintDates(sprint: Sprint) {
  const long = { day: 'numeric', month: 'long', year: 'numeric' } as const
  return `${format(sprint.weeks[1]!.opens, long)} to ${format(finalMinute(sprint), long)}`
}
/** "21 Dec – 20 Jan", or with the years. */
export function sprintSpan(sprint: Sprint, withYear = false) {
  const short: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', ...(withYear && { year: 'numeric' }) }
  return `${format(sprint.weeks[1]!.opens, short)} – ${format(finalMinute(sprint), short)}`
}

export const hacktoberfest = (sprint: Sprint) => [
  { row: 'When', theirs: 'October 2026', ours: sprintDates(sprint) },
  { row: 'How to take part', theirs: 'In-person Fests and online open-source AI activities', ours: 'Four weekly challenges online, with build days in Kochi and Calicut' },
  { row: 'What earns rewards', theirs: 'Collect virtual stickers by taking part in activities', ours: 'Each accepted challenge build moves you up the ladder: sticker, button badge, PCB badge, T-shirt' },
  { row: 'Physical rewards', theirs: 'Qualifying online participants get swag by mail', ours: 'Claim earned rewards in person at Maker Faire Kochi' },
] as const

export const STEPS = [
  { title: 'Register', text: 'Sign in and register once to get your maker passport. Build solo or with one registered teammate.' },
  { title: 'Build', text: 'One challenge drops every Monday. Build a finished product people can install and use.' },
  { title: 'Document', text: 'Use the README template in a public GitHub repository so someone else can rebuild your project.' },
  { title: 'Submit', text: 'Send one entry per challenge, with your repo, demo video and total build cost. Invite your teammate by passport handle. A reviewer responds within ' + REVIEW_HOURS + ' hours.' },
] as const

export const SOFTWARE_CHECKLIST = [
  { id: 'header', section: 'Header', needs: 'Project name, challenge week, team member names and city. Use maker handles or omit identifying details where privacy or consent requires it.' },
  { id: 'problem', section: 'The problem', needs: "2 to 3 sentences in your own words: who it's for and why it matters" },
  { id: 'demo', section: 'Demo', needs: 'A 60 to 120 second video of it working, plus at least 3 photos: the finished build, work in progress, the insides' },
  { id: 'how_it_works', section: 'How it works', needs: 'A block diagram or sketch of the parts and how they connect' },
  { id: 'bom', section: 'Bill of materials', needs: 'Every part with quantity, cost in ₹ and where to buy it; the total cost' },
  { id: 'build_steps', section: 'Build steps', needs: 'Numbered steps with photos, detailed enough to reproduce' },
  { id: 'code_and_files', section: 'Code and files', needs: 'Source code and applicable design files under an open licence' },
  { id: 'proof_it_works', section: 'Proof it works', needs: 'Evidence that meets the challenge brief, such as a transcript shared with consent or photos of it in use and the readings it collected. Keep reviewer-only proof videos private.' },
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
Team: <names or maker handles> · City: <city>

A project alias is fine. Use maker handles or omit identifying details when privacy
or consent requires it, especially for minors.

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

/**
 * The swag ladder: one reward per accepted challenge round (owner, 2026-12-11). `builds` is the
 * number of accepted challenge builds that earns it; `swag` picks the drawing (`MwmSwag.vue`);
 * `step`, `short` and `detail` are display copy.
 */
export const REWARDS = [
  { builds: 1, milestone: '1 accepted build', reward: 'Make with Makey sticker', swag: 'sticker', step: 'Round 1', short: 'Sticker', detail: 'Get your first challenge build accepted.' },
  { builds: 2, milestone: '2 accepted builds', reward: 'Pin-back button badge', swag: 'button', step: 'Round 2', short: 'Button badge', detail: 'A round pin-back badge for your second accepted build.' },
  { builds: 3, milestone: '3 accepted builds', reward: 'PCB badge', swag: 'pcb', step: 'Round 3', short: 'PCB badge', detail: 'A real circuit-board badge for your third accepted build.' },
  { builds: 4, milestone: '4 accepted builds (Finisher)', reward: 'Make with Makey T-shirt', swag: 'tshirt', step: 'Round 4', short: 'Finisher T-shirt', detail: 'Get all four challenge builds accepted.' },
] as const
/** On top of the ladder: a limited number of the top projects. */
export const TOP_PRIZE = {
  reward: 'Raspberry Pi Pico',
  swag: 'pico',
  text: 'The organizing team selects a limited number of top projects, and each wins a Raspberry Pi Pico.',
  selection: 'A limited number, selected by the organizing team.',
} as const
export type SwagKind = (typeof REWARDS)[number]['swag'] | typeof TOP_PRIZE.swag

/** How physical rewards reach makers. Shown wherever rewards are listed. */
export const CLAIM_NOTE = 'Rewards are physical swag, claimed in person at Maker Faire Kochi in the Make with Makey zone. Under-18s need a parent or guardian’s permission to claim.'

export const AWARDS = [
  { title: 'Best Project', text: 'Receives a prize and is featured at Maker Faire Kochi.' },
  { title: 'Top projects', text: 'The organizing team selects a limited number of top projects; each wins a Raspberry Pi Pico.' },
  { title: 'Community Choice', text: 'The eligible entry with the most GitHub stars is featured at Maker Faire Kochi.' },
  { title: 'Best build in each challenge', text: 'The top entry in each of the four challenges receives a sponsor coupon.' },
  { title: 'Best documentation', text: 'The project that is easiest to rebuild receives a sponsor coupon.' },
  { title: 'Make with Makey zone', text: 'Finishers and award winners demo their builds in a dedicated area at Maker Faire Kochi.' },
] as const

export const RUBRIC = [
  { criterion: 'Works and meets the brief', weight: 25 },
  { criterion: 'Completeness: a finished product someone can install and use', weight: 25 },
  { criterion: 'Documentation and reproducibility', weight: 20 },
  { criterion: 'Usefulness and local impact', weight: 20 },
  { criterion: 'Creativity', weight: 10 },
] as const

export const REMIX_BONUS = 10

export const weeklyRhythm = (sprint: Sprint) => [
  { day: 'Monday', text: 'Challenge drop, with a live session explaining the brief.' },
  { day: 'Saturday', text: 'Maker Corners build days in Kochi and Calicut.' },
  { day: finalLabel(sprint), text: 'Final submissions close, followed by a recap of accepted builds and the leaderboard.' },
] as const

export const rules = (sprint: Sprint) => [
  'Anyone can enter, from anywhere. Enter solo or as a duo. Each person can be on one team per challenge.',
  'Submit one build per team per challenge. Build it during the sprint and document any reuse of your earlier code or parts.',
  'AI tools are allowed. Name the tools and explain how you used them in your write-up.',
  'For Weeks 1–4, submit a public GitHub repository, a working demo video link, a live demo link where applicable, your team details and total BOM cost. Choose whether we may feature your build at Maker Faire Kochi.',
  'Keep private proof videos out of your public repository. Under-18s need permission from a parent or guardian to enter and claim rewards.',
  'Copied or spam entries are marked not accepted. Two such entries disqualify the participant.',
  'All challenges stay open after release until ' + format(finalMinute(sprint), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' at 23:59 IST.',
  'A reviewer checks your build against the brief and documentation checklist and responds within ' + REVIEW_HOURS + ' hours. If it needs changes, revise and resubmit before the final deadline.',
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
      'Link a 60 to 120 second demo video that shows your finished build working. Week 0 uses the warm-up instructions.',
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
      'We use your registration and submissions to run the sprint and hand out rewards. Public listings are opt-in. Makers under 18 can appear in anonymous district totals with consent.',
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
export function weekIsOpen(week: Week, now: Date, deadline: Date): boolean {
  return isRevealed(week, now) && now < deadline
}

export function registrationIsOpen(now: Date, deadline: Date): boolean {
  return now >= REGISTRATION_OPENS && now < deadline
}

export type WindowPhase = 'upcoming' | 'open' | 'closed'

export function sprintWindows(now: Date, { weeks, deadline }: Sprint) {
  const phase = (opens: Date | null): WindowPhase =>
    !opens || now < opens ? 'upcoming' : now < deadline ? 'open' : 'closed'
  return {
    registration: phase(REGISTRATION_OPENS),
    submissions: phase(weeks[0]!.opens),
  }
}

/** Compatibility flag for stored entries and older API clients. */
export function isOnTime(week: Week, at: Date, deadline: Date): boolean {
  return week.id !== 0 && weekIsOpen(week, at, deadline)
}

export type Phase =
  | { kind: 'before'; next: Week }
  | { kind: 'week'; week: Week; next: Week | null }
  | { kind: 'judging' }

/** Where the sprint is at `now`. The latest dropped challenge is "the week". */
export function currentPhase(now: Date, { weeks, deadline }: Sprint): Phase {
  const i = weeks.findLastIndex(week => isRevealed(week, now))
  if (i < 0) return { kind: 'before', next: weeks[0]! }
  if (now >= deadline) return { kind: 'judging' }
  return { kind: 'week', week: weeks[i]!, next: weeks[i + 1] ?? null }
}
