/**
 * Central configuration and constants for Make with Makey (Online Build Sprint).
 * All event dates, release schedules, rewards, judging rubric, documentation
 * checklist, licences, and district lists live here as the single source of truth.
 */

/**
 * Release time in IST (24-hour HH:MM).
 * TODO(maintainer): Confirm RELEASE_TIME_IST (currently defaulting to 09:00 IST).
 */
export const RELEASE_TIME_IST = '09:00'

/**
 * NOTE ON MAKER FAIRE KOCHI DATE DISCREPANCY:
 * The Make with Makey brief mentions 6–7 February 2027, whereas the existing
 * website's EVENT configuration (`app/composables/useCountdown.ts`) and an
 * earlier owner confirmation specify 5–6 February 2027.
 * Do not modify EVENT or publish a conflicting date; this flag tracks the
 * pending maintainer confirmation.
 */
export const FAIRE_DATE_REQUIRES_CONFIRMATION = true

export interface SprintWeekMeta {
  week: 0 | 1 | 2 | 3 | 4
  label: string
  codename: string
  releaseIso: string
  releaseDateLabel: string
  isBonusKickoff?: boolean
}

export const SPRINT_WEEKS: readonly SprintWeekMeta[] = [
  {
    week: 0,
    label: 'Week 0',
    codename: 'Hello Maker',
    releaseIso: `2026-12-14T${RELEASE_TIME_IST}:00+05:30`,
    releaseDateLabel: '14 December 2026',
    isBonusKickoff: true,
  },
  {
    week: 1,
    label: 'Week 1',
    codename: 'Drop 01',
    releaseIso: `2026-12-21T${RELEASE_TIME_IST}:00+05:30`,
    releaseDateLabel: '21 December 2026',
  },
  {
    week: 2,
    label: 'Week 2',
    codename: 'Drop 02',
    releaseIso: `2026-12-28T${RELEASE_TIME_IST}:00+05:30`,
    releaseDateLabel: '28 December 2026',
  },
  {
    week: 3,
    label: 'Week 3',
    codename: 'Drop 03',
    releaseIso: `2027-01-04T${RELEASE_TIME_IST}:00+05:30`,
    releaseDateLabel: '4 January 2027',
  },
  {
    week: 4,
    label: 'Week 4',
    codename: 'Drop 04',
    releaseIso: `2027-01-11T${RELEASE_TIME_IST}:00+05:30`,
    releaseDateLabel: '11 January 2027',
  },
] as const

export const SPRINT_START_ISO = `2026-12-21T${RELEASE_TIME_IST}:00+05:30`
export const SPRINT_DEADLINE_ISO = '2027-01-20T23:59:59+05:30'
export const SPRINT_DEADLINE_LABEL = '20 January 2027, 23:59 IST'
export const SPRINT_REVIEW_SLA_HOURS = 48

export const BUILD_DAYS = [
  { iso: '2026-12-26', label: '26 December 2026' },
  { iso: '2027-01-02', label: '2 January 2027' },
  { iso: '2027-01-09', label: '9 January 2027' },
  { iso: '2027-01-16', label: '16 January 2027' },
] as const

export const BUILD_DAY_LOCATIONS = [
  { city: 'TinkerSpace, Kochi', note: 'Optional offline build space' },
  { city: 'TinkerSpace, Calicut', note: 'Optional offline build space' },
] as const

export const BUILD_DAY_VENUE_STATUS = 'To be announced'

export const BUILD_DAY_FACILITIES = [
  'Components shelf',
  'Mentors on hand',
  '3D printer time',
] as const

export const SPRINT_REWARDS = [
  {
    id: 'week0-sticker',
    threshold: 'Week 0 submission',
    reward: 'Getting Started sticker',
    note: 'Earned for submitting the Hello Maker kickoff.',
  },
  {
    id: 'challenge-sticker',
    threshold: 'Each accepted challenge (Weeks 1–4)',
    reward: 'That week’s sticker',
    note: 'One unique stamp & sticker per accepted challenge.',
  },
  {
    id: 'round-badge',
    threshold: '2 accepted builds',
    reward: 'Round Badge',
    note: 'Physical enamel-style badge.',
  },
  {
    id: 'pcb-badge',
    threshold: '3 accepted builds',
    reward: 'PCB Badge',
    note: 'Custom circuit-board badge.',
  },
  {
    id: 'tshirt',
    threshold: '4 accepted builds',
    reward: 'Make with Makey T-shirt',
    note: 'Claimed in person at Maker Faire Kochi.',
  },
] as const

export const SPRINT_AWARDS = [
  { title: 'Best Project', prize: 'To be announced' },
  { title: 'Community Choice', prize: 'To be announced' },
  { title: 'Best Build per Challenge', prize: 'To be announced' },
  { title: 'Best Documentation', prize: 'To be announced' },
] as const

export const SPRINT_WINNERS_DATE = 'To be announced'

export const JUDGING_RUBRIC = [
  { criterion: 'Works and meets the brief', points: '25' },
  { criterion: 'Completeness', points: '25' },
  { criterion: 'Documentation and reproducibility', points: '20' },
  { criterion: 'Usefulness and local impact', points: '20' },
  { criterion: 'Creativity', points: '10' },
  { criterion: 'Remix bonus', points: '+10' },
] as const

export const PARTICIPATION_RULES = [
  'Open to anyone, anywhere — free entry.',
  'Solo or duo teams (max 2 members).',
  'One entry per team per challenge.',
  'A participant can belong to only one team per challenge.',
  'AI tools are allowed, provided their usage is disclosed.',
  'Reusing your own previous code or hardware is allowed if documented.',
  'Copied or spam submissions are not accepted. Two disqualifying submissions result in disqualification.',
  'All weeks remain open for submission until 20 January 2027, 23:59 IST.',
] as const

export const SPRINT_LICENCES = {
  code: ['MIT', 'Apache-2.0'],
  hardware: ['CERN-OHL-P', 'CC BY-SA 4.0'],
} as const

export const DOCUMENTATION_CHECKLIST = [
  { id: 'header', num: '01', title: 'Header', hint: 'Project name, one-line summary, team & week' },
  { id: 'problem', num: '02', title: 'The problem', hint: 'What you are solving and why it matters' },
  { id: 'demo', num: '03', title: 'Demo', hint: 'Photos, live link, or working demo video' },
  { id: 'how_it_works', num: '04', title: 'How it works', hint: 'Architecture, circuit, or mechanism overview' },
  { id: 'bom', num: '05', title: 'Bill of materials', hint: 'Parts list, quantities, and total cost in INR' },
  { id: 'build_steps', num: '06', title: 'Build steps', hint: 'Reproducible step-by-step instructions' },
  { id: 'code_and_files', num: '07', title: 'Code and files', hint: 'Source code, CAD/PCB files, and licence' },
  { id: 'proof_it_works', num: '08', title: 'Proof it works', hint: 'Test results, measurements, or working demo' },
  { id: 'what_we_learned', num: '09', title: 'What we learned', hint: 'Challenges, dead ends, and takeaways' },
  { id: 'credits_and_ai', num: '10', title: 'Credits and AI use', hint: 'Attributions, prior work reused, and AI disclosure' },
] as const

export const KERALA_DISTRICTS = [
  'Thiruvananthapuram',
  'Kollam',
  'Pathanamthitta',
  'Alappuzha',
  'Kottayam',
  'Idukki',
  'Ernakulam',
  'Thrissur',
  'Palakkad',
  'Malappuram',
  'Kozhikode',
  'Wayanad',
  'Kannur',
  'Kasaragod',
  'Elsewhere',
] as const

export type KeralaDistrict = typeof KERALA_DISTRICTS[number]

export const BUILD_ATHON_PREFS = [
  { value: 'online', label: 'Online (build from anywhere)' },
  { value: 'kochi', label: 'TinkerSpace, Kochi (offline build days)' },
  { value: 'calicut', label: 'TinkerSpace, Calicut (offline build days)' },
] as const

export type BuildAthonPref = typeof BUILD_ATHON_PREFS[number]['value']

export const ENTRY_STATUSES = [
  { value: 'not_submitted', label: 'Not submitted' },
  { value: 'pending_review', label: 'Pending review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'requires_action', label: 'Requires action' },
  { value: 'rejected', label: 'Rejected' },
] as const

export type EntryStatus = typeof ENTRY_STATUSES[number]['value']

export const SPRINT_PRIVACY = {
  contactEmail: 'makerfairekochi@gmail.com',
  purpose: 'We collect your name, email, city/district, and GitHub handle solely to administer Make with Makey, verify submissions, issue digital stamps, and coordinate physical rewards at Maker Faire Kochi.',
  retention: 'Sprint participant and submission data is retained for the duration of Maker Faire Kochi 2027 and deleted or anonymised within 90 days after the event, unless you consent to public listing of your accepted project.',
} as const
