import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { currentPhase, DEFAULT_SPRINT, deadlineDate, deadlineInstant, DOC_CHECKLIST, HARDWARE_CHECKLIST, isOnTime, istDate, istInstant, istLocal, publicSprint, REGISTRATION_OPENS, registrationIsOpen, REWARDS, SEALED, toSprint, weekIsOpen } from '../shared/mwm/schedule'
import { validateChallenge, validateDeadline } from '../shared/mwm/challenge'
import { generateHandle, generatePassportNumber, githubRepository, HANDLE_RE, validateEntry as validateEntryFor, validateParticipant, validateRegistration, validateSubmission, validateUploadRequest } from '../shared/mwm/validate'
import { registrationGoogleBody, submissionGoogleBody } from '../shared/mwm/googleForm'
import { isEntryPublic, isParticipantCounted, ownPassport, publicEntry, publicPassport } from '../shared/mwm/publish'
import { rewardsFor } from '../shared/mwm/rewards'
import { sniffPhotoType } from '../shared/mwm/photo'
import type { EntryInput, EntryRow, HardwareCheck, ParticipantInput, ParticipantRow } from '../shared/mwm/types'
import { mwmChallenge } from '../server/utils/mwmChallenge'
import { testMwmRuntime } from './test-mwm-runtime'

let failed = 0
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('FAIL:', msg)
    failed++
  } else {
    console.log('PASS:', msg)
  }
}

const ist = (s: string) => new Date(`${s}+05:30`)

// This repository is public: Weeks 2-4 here are made up, times included. Never put the real ones in a test.
const DEADLINE = DEFAULT_SPRINT.deadline
const REVEALS = ['2026-12-14T00:00', '2026-12-21T00:00', '2026-12-24T09:20', '2027-01-07T18:30', '2027-01-18T07:45']
const SPRINT = toSprint({ deadline: DEADLINE.toISOString(), weeks: DEFAULT_SPRINT.weeks.map(({ id, title, short, build }) => ({
  id, opens: istInstant(REVEALS[id]!).toISOString(),
  ...(id < 2 ? { title, short, build } : { title: `Test week ${id}`, short: `Fixture ${id}`, build: { date: '2027-01-19', event: `Event ${id}`, what: `What ${id}` } }),
})) })
const validateEntry = (raw: Parameters<typeof validateEntryFor>[0], now: Date) => validateEntryFor(raw, now, SPRINT)

const finalHalfSecond = ist('2027-01-20T23:59:59.500')
assert(DEADLINE.toISOString() === '2027-01-20T18:30:00.000Z', 'deadline is 21 Jan midnight IST')
assert(DEFAULT_SPRINT.weeks.every(({ id, title, short, opens, build }) => id < 2
  ? opens && +opens === +istInstant(REVEALS[id]!) && title !== SEALED && build
  : title === SEALED && short === SEALED && opens === null && build === null), 'the schedule in the repository names only Weeks 0 and 1')
for (const week of SPRINT.weeks) {
  const opens = week.opens!
  const before = new Date(+opens - 1)
  assert(!weekIsOpen(week, before, DEADLINE) && weekIsOpen(week, opens, DEADLINE), `week ${week.id} opens at its exact IST minute`)
  assert(weekIsOpen(week, finalHalfSecond, DEADLINE) && !weekIsOpen(week, DEADLINE, DEADLINE),
    `week ${week.id} accepts builds until the shared deadline`)
  assert(isOnTime(week, finalHalfSecond, DEADLINE) === (week.id !== 0), `week ${week.id} uses the shared deadline for the legacy timing flag`)
  const sample = { summary: 'SECRET', mustHave: ['SECRET'], stretch: [], startingPoints: 'SECRET', whyHere: 'SECRET' }
  // Even if the database handed over a sealed brief, the date check still withholds it, with the name and the date.
  assert(JSON.stringify(mwmChallenge(week, before, sample)) === JSON.stringify({ id: week.id, label: SEALED, dropsAt: null })
    && JSON.stringify(publicSprint(SPRINT, before).weeks[week.id]) === JSON.stringify({ id: week.id, title: SEALED, short: SEALED, opens: null, build: null }),
  `week ${week.id} is only "${SEALED}" 1 ms before it opens`)
  const released = mwmChallenge(week, opens, sample)
  const shown = publicSprint(SPRINT, opens).weeks[week.id]!
  assert('mustHave' in released && released.label === week.title && released.dropsAt === opens.toISOString()
    && shown.title === week.title && shown.opens === opens.toISOString() && shown.build === week.build, `week ${week.id} is shown in full at the instant`)
  assert(!('mustHave' in mwmChallenge(week, opens)), `week ${week.id} shows only its title while nobody has written its brief`)
}
const unscheduled = DEFAULT_SPRINT.weeks[2]!
assert(!weekIsOpen(unscheduled, finalHalfSecond, DEADLINE) && !isOnTime(unscheduled, finalHalfSecond, DEADLINE)
  && mwmChallenge(unscheduled, finalHalfSecond).dropsAt === null, 'a week without a reveal time never opens')

assert(currentPhase(ist('2026-12-13T23:59:59'), SPRINT).kind === 'before', 'before kick-off')
const p0 = currentPhase(ist('2026-12-14T00:00:00'), SPRINT)
assert(p0.kind === 'week' && p0.week.id === 0 && p0.next?.id === 1, 'kick-off is week 0, next week 1')
const p3 = currentPhase(new Date('2027-01-07T13:00:00Z'), SPRINT)
assert(p3.kind === 'week' && p3.week.id === 3, 'UTC instant maps to an 18:30 IST reveal')
const p4 = currentPhase(finalHalfSecond, SPRINT)
assert(p4.kind === 'week' && p4.week.id === 4 && p4.next === null, 'week 4 remains current to the deadline')
const sealedPhase = currentPhase(finalHalfSecond, DEFAULT_SPRINT)
assert(sealedPhase.kind === 'week' && sealedPhase.week.id === 1 && sealedPhase.next?.title === SEALED, 'unscheduled weeks never become current')
assert(currentPhase(DEADLINE, SPRINT).kind === 'judging'
  && currentPhase(ist('2027-01-31T00:00:00'), SPRINT).kind === 'judging', 'no announcement scheduled without a confirmed date')

// The admin editor's rules.
assert(istLocal(istInstant('2027-01-07T18:30')) === '2027-01-07T18:30' && istDate(istInstant('2027-01-07T00:00')) === '2027-01-07'
  && deadlineDate(deadlineInstant('2027-01-20')) === '2027-01-20' && +deadlineInstant('2027-01-20') === +DEADLINE, 'IST wall clock and deadline day round-trip')
const editing = ist('2026-12-25T12:00:00')
const edit = { week: 3 as const, revision: 0, title: ' Test title ', short: 'Test', reveal: REVEALS[3]!, summary: 'S', mustHave: ['One', ' '], stretch: [],
  startingPoints: 'P', whyHere: 'W', buildDate: '', buildEvent: '', buildWhat: '' }
const problems = (change: object) => {
  const result = validateChallenge({ ...edit, ...change }, SPRINT, editing)
  return result.ok ? '' : result.errors.join('. ')
}
const edited = validateChallenge(edit, SPRINT, editing)
assert(edited.ok && edited.data.title === 'Test title' && edited.data.mustHave.join() === 'One' && +edited.data.opens! === +istInstant(REVEALS[3]!), 'a week edit is trimmed')
for (const [change, message] of [
  [{ week: 5 }, 'Choose a challenge week'], [{ revision: -1 }, 'Refresh and try again'], [{ title: ' ' }, 'Title is required'],
  [{ short: 'x'.repeat(31) }, 'Short name must be at most 30 characters'], [{ mustHave: [] }, 'Must have needs at least one line'],
  [{ stretch: Array(13).fill('x') }, 'Stretch can have at most 12 lines'], [{ buildEvent: 'Only a name' }, 'Build day details is required. Choose the build day date'],
  [{ reveal: undefined }, 'Choose a valid reveal date and time'], [{ reveal: '2027-02-30T10:00' }, 'Choose a valid reveal date and time'],
  [{ reveal: '2027-01-08' }, 'Choose a valid reveal date and time'], [{ reveal: '2026-12-25T12:00' }, 'The reveal time must be in the future'],
  [{ reveal: REVEALS[4] }, 'Weeks must open in order'], [{ week: 4, reveal: '2027-01-21T00:00' }, 'The reveal time must be before the final deadline'],
  [{ week: 2, reveal: '2026-12-26T10:00' }, 'This week has already opened, so its reveal time is fixed'], [{ week: 2, reveal: '' }, 'This week has already opened, so its reveal time is fixed'],
  [{ week: 2, reveal: REVEALS[2] }, ''], [{ reveal: '' }, ''],
] as [object, string][]) assert(problems(change) === message, message || 'an opened week can keep its time, and a sealed one can lose it')
for (const [deadline, ok] of [['2027-01-18', true], ['2027-01-17', false], ['2026-12-24', false], ['2027-02-30', false], ['', false]] as const) {
  assert(validateDeadline({ deadline, revision: 0 }, SPRINT, editing).ok === ok, `final day "${deadline}" is ${ok ? 'accepted' : 'refused'}`)
}

// This repository is public: nothing about an unopened week may sit in it. The private seed exists only on organizers' machines.
// A finding prints the file, line and column name, never the text.
const root = fileURLToPath(new URL('..', import.meta.url))
const privateSeed = root + 'server/database/private/mwm_briefs.sql'
if (existsSync(privateSeed)) {
  const seed = readFileSync(privateSeed, 'utf8')
  const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? []
  const terms: { column: string, pattern: RegExp }[] = []
  for (const [, column, quoted] of seed.matchAll(/(\w+) = '((?:[^']|'')*)'/g)) {
    const value = quoted!.replaceAll("''", "'")
    const add = (source: string) => terms.push({ column: column!, pattern: new RegExp(source, 'gi') })
    if (column === 'opens_at' || column === 'build_date') {
      const day = column === 'opens_at' ? istDate(new Date(value)) : value
      if (column === 'opens_at') add(value.slice(0, 16)) // the UTC spelling
      const [year, month, date] = day.split('-') as [string, string, string]
      const name = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(day))
      const names = `${name.slice(0, 3)}(?:${name.slice(3)})?`
      const d = `0?${+date}(?:st|nd|rd|th)?`
      add(`\\b(?:${year}-${month}-${date}|${year}${month}${date}|${date}[/.]${month}[/.]${year}|${d}\\s+${names}|${names}\\s+${d})(?!\\d)`)
      continue
    }
    for (const text of value.startsWith('[') ? JSON.parse(value) as string[] : [value]) {
      const parts = words(text)
      const named = ['title', 'short', 'build_event'].includes(column!)
      // Any punctuation or line break between the words, so a slug or wrapped comment counts too.
      if (parts.length > 1 && (named || text.length >= 25)) add(`\\b${parts.join('[^a-z0-9]+')}\\b`)
      // One ordinary word says nothing in prose; on its own as a whole string or element it is the name.
      else if (named && parts.length === 1) add(`(['"\`>])\\s*${parts[0]}\\s*(?:\\1|<)`)
    }
  }
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(f => /\.(?:ts|mts|js|mjs|vue|css|sql|json|jsonc|md|html|txt|svg|ya?ml|toml|py|sh)$/.test(f) && f !== 'package-lock.json' && existsSync(root + f))
  const leaks = files.flatMap((f) => {
    const source = readFileSync(root + f, 'utf8').replaceAll("''", "'").replaceAll("\\'", "'")
    return terms.flatMap(({ column, pattern }) => [...source.matchAll(pattern)].map(m => `${f}:${source.slice(0, m.index).split('\n').length} (${column})`))
  })
  const covered = (folder: string) => files.some(f => f.startsWith(folder))
  assert(terms.length > 30 && ['app/', 'shared/', 'scripts/', 'docs/', 'server/database/migrations/'].every(covered)
    && !files.some(f => f.startsWith('server/database/private/')), 'the leak scan covers the whole repository, and git ignores the private seed')
  assert(!leaks.length, `no name, date or brief of an unopened week is in the repository${leaks.length ? ':\n  ' + [...new Set(leaks)].join('\n  ') : ''}`)
} else console.log('SKIP: no private seed here, so the repository was not searched for unopened weeks')

// Registration.
assert(!registrationIsOpen(new Date(REGISTRATION_OPENS.getTime() - 1), DEADLINE) && registrationIsOpen(REGISTRATION_OPENS, DEADLINE)
  && registrationIsOpen(finalHalfSecond, DEADLINE) && !registrationIsOpen(DEADLINE, DEADLINE), 'registration includes the opening instant and excludes the deadline')
const reg = { name: 'Ada', email: 'Ada@Example.com ', city: 'Kochi', team: '', buildathon: 'kochi' as const, under18: false, guardianConsent: false, website: '' }
const r = validateRegistration(reg)
assert(r.ok && r.data.email === 'ada@example.com' && r.data.team === null, 'valid registration, email lowercased, empty team null')
assert(!validateRegistration({ ...reg, website: 'x' }).ok, 'registration honeypot rejected')
assert(!validateRegistration({ ...reg, buildathon: 'mars' as never }).ok, 'unknown build-a-thon rejected')
assert(!validateRegistration({ ...reg, under18: true }).ok, 'under 18 without consent rejected')
const minor = validateRegistration({ ...reg, under18: true, guardianConsent: true })
assert(minor.ok && minor.data.guardian_consent, 'under 18 with consent passes')
const adult = validateRegistration({ ...reg, guardianConsent: true })
assert(adult.ok && !adult.data.guardian_consent, 'guardian consent only stored for under-18s')
assert(!validateRegistration({ ...reg, name: 'x'.repeat(121) }).ok, 'name cap')

// Submission.
const now = ist('2026-12-30T12:00:00')
const key = 'proof/w1/0b7e7c1e-5f2a-4c7e-9d3b-1a2b3c4d5e6f.mp4'
const sub = {
  email: 'ada@example.com', week: 1 as const, projectName: 'Test box', team: 'Ada', city: 'Kochi',
  projectUrl: 'https://github.com/ada/air', demoUrl: 'https://youtu.be/x', bomCostInr: 2400,
  proofVideoKey: key, aiDisclosed: true, consentFeature: true, notes: '', website: '',
}
const s = validateSubmission(sub, now)
assert(s.ok && s.data.proof_video_key === key && s.data.notes === null, 'valid submission')
assert(!validateSubmission({ ...sub, week: 3 }, now).ok, 'week not yet dropped rejected')
assert(!validateSubmission({ ...sub, projectUrl: 'javascript:alert(1)' }, now).ok, 'non-https project url rejected')
assert(!validateSubmission({ ...sub, demoUrl: 'http://youtu.be/x' }, now).ok, 'http demo url rejected')
assert(!validateSubmission({ ...sub, bomCostInr: 12.5 }, now).ok, 'fractional BOM rejected')
assert(!validateSubmission({ ...sub, bomCostInr: -1 }, now).ok, 'negative BOM rejected')
assert(!validateSubmission({ ...sub, aiDisclosed: false }, now).ok, 'AI disclosure required')
assert(!validateSubmission({ ...sub, proofVideoKey: 'proof/w0/0b7e7c1e-5f2a-4c7e-9d3b-1a2b3c4d5e6f.mp4' }, now).ok, 'proof key from another week rejected')
assert(!validateSubmission({ ...sub, proofVideoKey: '../secrets.mp4' }, now).ok, 'arbitrary proof key rejected')
assert(validateSubmission({ ...sub, proofVideoKey: '' }, now).ok, 'proof video optional')
assert(!validateSubmission({ ...sub, week: 7 as never }, now).ok, 'unknown week rejected')

// Upload request.
assert(validateUploadRequest({ email: 'a@b.co', week: 1, size: 10, contentType: 'video/mp4' }, now).ok, 'valid upload request')
assert(!validateUploadRequest({ email: 'a@b.co', week: 1, size: 501 * 1024 * 1024, contentType: 'video/mp4' }, now).ok, 'over 500 MB rejected')
assert(!validateUploadRequest({ email: 'a@b.co', week: 1, size: 10, contentType: 'image/png' }, now).ok, 'non-video rejected')
assert(!validateUploadRequest({ email: 'a@b.co', week: 4, size: 10, contentType: 'video/mp4' }, now).ok, 'upload for unopened week rejected')

// Google bodies carry the labels, not the internal values.
if (r.ok) assert(registrationGoogleBody(r.data).get('entry.0000000004') === 'Kochi', 'build-a-thon label sent to Google')
if (s.ok) assert(submissionGoogleBody(s.data).get('entry.0000000011') === 'Week 1', 'week label sent to Google')

// Clerk-backed participant and entry inputs.
const profile: ParticipantInput = {
  name: ' Ada ', city: 'Kochi', district: 'Ernakulam', buildathon: 'kochi', github_username: 'ada-1',
  designation: 'student', organisation: ' Maker College ', phone: ' +91 1234567890 ',
  under18: false, guardian_consent: true, public_listing_consent: true, feature_consent: false,
}
const participant = validateParticipant({ ...profile, ...{ email: 'spoof@example.com', clerk_user_id: 'spoof' } })
assert(participant.ok && participant.data.name === 'Ada' && !participant.data.guardian_consent
  && participant.data.organisation === 'Maker College' && participant.data.phone === '+91 1234567890'
  && !('email' in participant.data) && !('clerk_user_id' in participant.data), 'participant fields exclude identity supplied by the body')
assert(validateParticipant({ ...profile, district: 'Elsewhere', github_username: '' }).ok, 'Elsewhere and empty GitHub username allowed')
assert(!validateParticipant({ ...profile, district: 'Kochi' as never }).ok, 'city is not a district')
assert(!validateParticipant({ ...profile, github_username: 'ada_l' }).ok
  && !validateParticipant({ ...profile, github_username: 'a'.repeat(40) }).ok, 'GitHub username format and length')
assert(!validateParticipant({ ...profile, under18: true, guardian_consent: false }).ok
  && validateParticipant({ ...profile, under18: true }).ok && !validateParticipant({ ...profile, under18: undefined }).ok, 'age declaration and guardian consent')
const minorProfile = validateParticipant({ ...profile, under18: true, map_count_consent: true })
assert(minorProfile.ok && minorProfile.data.map_count_consent && !minorProfile.data.public_listing_consent
  && participant.ok && !participant.data.map_count_consent, 'map opt-in defaults off and is independent of age and listing')
for (const designation of ['student', 'professional', 'educator'] as const) {
  assert(!validateParticipant({ ...profile, designation, organisation: ' ' }).ok, `${designation} requires an organisation`)
}
assert(!validateParticipant({ ...profile, designation: undefined }).ok
  && !validateParticipant({ ...profile, designation: 'other' }).ok
  && !validateParticipant({ ...profile, designation: 'other', designation_other: 'x'.repeat(81) }).ok
  && validateParticipant({ ...profile, designation: 'other', designation_other: 'Retired maker', organisation: null }).ok
  && validateParticipant({ ...profile, designation: 'hobbyist', organisation: null, phone: null }).ok, 'designation and conditional profile fields')
for (const phone of ['123456', '+1234567890123456', '1+23456789', '+91-1234567890', '+91  123 456 789 01 23']) {
  assert(!validateParticipant({ ...profile, phone }).ok, `invalid phone ${phone}`)
}

const entryProof = 'proof/w2/0b7e7c1e-5f2a-4c7e-9d3b-1a2b3c4d5e6f/0b7e7c1e-5f2a-4c7e-9d3b-1a2b3c4d5e6f.mp4'
const build: EntryInput = {
  week: 2, team_name: 'Test Makers', project_title: 'Test box', summary: 'A box that measures something useful.',
  repo_url: 'https://github.com/ada-maker/air_2.git/tree/main#readme', build_type: 'software',
  video_url: 'https://youtu.be/example', proof_video_key: entryProof, bom_cost_inr: 2400, ai_used: false,
  checklist: [DOC_CHECKLIST[0].id], feature_consent: false, public_listing_consent: true, invite_handles: [' Ada-1 '],
}
const validBuild = validateEntry(build, now)
assert(validBuild.ok && validBuild.data.invite_handles[0] === 'ada-1' && validBuild.data.demo_url === null
  && validBuild.data.proof_video_key === entryProof && validBuild.data.repo_url === 'https://github.com/ada-maker/air_2/tree/main#readme',
  'new entry strips the .git suffix and normalizes optional fields and invites')
for (const url of ['https://example.com/air', 'https://github.com.evil/ada/air', 'https://github.com@evil/ada/air',
  'https://github.com/ada', 'https://github.com/ada/../evil', 'https://github.com/ada/foo/../evil', 'https://github.com/ada/..git']) {
  assert(githubRepository(url) === null, `invalid GitHub repository ${url}`)
}
assert(!validateEntry({ ...build, build_type: undefined }, now).ok, 'build type required')
assert(!validateEntry({ ...build, repo_url: 'http://example.com' }, now).ok
  && !validateEntry({ ...build, video_url: 'javascript:alert(1)' }, now).ok, 'new entry rejects non-HTTPS links')
assert(!validateEntry({ ...build, project_title: '🛠🛠' }, now).ok
  && !validateEntry({ ...build, summary: 'x'.repeat(501) }, now).ok, 'title minimum and summary cap match SQLite character counts')
assert(!validateEntry({ ...build, ai_used: true }, now).ok
  && validateEntry({ ...build, ai_used: true, ai_disclosure: 'Used AI to draft tests.' }, now).ok, 'AI disclosure required when used')
assert(!validateEntry({ ...build, checklist: ['unknown' as never] }, now).ok
  && validateEntry({ ...build, checklist: [] }, now).ok, 'checklist is a subset of published IDs')
const hardware: HardwareCheck[] = HARDWARE_CHECKLIST.map(({ id, allowNA }) =>
  allowNA ? { id, state: 'not_applicable', reason: ' Paper model ' } : { id, state: 'included' })
for (const build_type of ['hardware', 'both'] as const) {
  const result = validateEntry({ ...build, build_type, checklist: hardware }, now)
  assert(result.ok && JSON.stringify(result.data.checklist).includes('"reason":"Paper model"')
    && !validateEntry({ ...build, build_type, checklist: hardware.slice(0, -1) }, now).ok, `${build_type} requires all four decisions`)
}
for (const check of [
  { id: 'hw_bom', state: 'not_applicable', reason: 'none' },
  { id: 'hw_photos', state: 'not_applicable', reason: 'none' },
  { id: 'hw_schematic', state: 'not_applicable' },
  { id: 'hw_design_files', state: 'not_applicable', reason: 'x'.repeat(121) },
] as const) {
  assert(!validateEntry({ ...build, build_type: 'hardware', checklist: hardware.map(item => item.id === check.id ? check : item) }, now).ok,
    `rejects invalid ${check.id} decision`)
}
assert(!validateEntry({ ...build, checklist: hardware }, now).ok, 'software accepts only the software checklist')
assert(!validateEntry({ ...build, invite_handles: ['ada', 'bob'] }, now).ok, 'a duo can invite only one teammate')
assert(!validateEntry({ ...build, video_url: null }, now).ok
  && validateEntry({ ...build, week: 0, proof_video_key: null, video_url: null }, now).ok,
'working demo links are required for Weeks 1–4 and optional for the warm-up')
assert(!validateEntry({ ...build, proof_video_key: key }, now).ok
  && !validateEntry({ ...build, proof_video_key: entryProof.replace('/w2/', '/w1/') }, now).ok, 'new proof keys carry the target and matching week')
assert(validateEntry({ ...build, bom_cost_inr: 10_000_000 }, finalHalfSecond).ok
  && !validateEntry({ ...build, bom_cost_inr: 10_000_001 }, now).ok
  && !validateEntry(build, DEADLINE).ok, 'new entry BOM cap and final-deadline boundary')
assert(!validateEntry({ ...build, week: 3 }, now).ok && !validateEntry({ ...build, website: 'bot' }, now).ok, 'undropped week and honeypot rejected')

// Deterministic identifiers, including names with no ASCII letters.
assert(generateHandle('Áda Lovelace', () => 0) === 'ada-lovelace-000000', 'handle normalizes a name and uses the injected random source')
assert(HANDLE_RE.test(generateHandle('മലയാളം', () => 0.5))
  && generateHandle('x'.repeat(120), () => 0.5).length === 40, 'handle fallback and cap')
assert(generatePassportNumber(() => 0) === 'MWM-27-AAAAA'
  && /^MWM-27-[A-Z0-9]{5}$/.test(generatePassportNumber(() => 0.99999)), 'passport number format and deterministic suffix')

// Publication depends on the complete confirmed roster. The passport uses the same policy.
const maker: ParticipantRow & { disqualified: boolean } = {
  id: 'ada', clerk_user_id: 'user_ada', email: 'ada@example.com', name: 'Ada', city: 'Kochi', district: 'Ernakulam',
  handle: 'ada-1', passport_number: 'MWM-27-AAAAA', under18: 0, guardian_consent: 0, public_listing_consent: 1,
  map_count_consent: 0, feature_consent: 0, github_username: 'ada', buildathon: 'kochi', disqualified: false, created_at: '', updated_at: '',
  designation: 'student', designation_other: null, organisation: 'Maker College', phone: '+91 1234567890',
  photo_key: 'mwm/photos/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002.webp', photo_updated_at: '',
}
const accepted: EntryRow = {
  id: 'air', lead_id: maker.id, week: 2, status: 'accepted', on_time: 1, team_name: build.team_name, project_title: build.project_title,
  summary: build.summary, repo_url: build.repo_url, demo_url: null, video_url: null, proof_video_key: entryProof,
  bom_cost_inr: 2400, ai_used: 0, ai_disclosure: null, checklist: '[]', repo_checks: null, feature_consent: 0,
  public_listing_consent: 1, reviewer_note: 'private', reviewed_by: 'organizer', reviewed_at: '', reject_reason: null,
  build_type: 'software', revision: 1, submitted_at: '', updated_at: '',
}
const lead = { entry_id: accepted.id, participant_id: maker.id, state: 'confirmed' as const, under18: 0 as const, public_listing_consent: 1 as const, disqualified: false }
const teammate = { ...lead, participant_id: 'bob' }
assert(isEntryPublic(accepted, [lead, teammate]) && !isEntryPublic(accepted, [teammate]), 'an accepted entry needs its confirmed lead')
assert(!isEntryPublic({ ...accepted, public_listing_consent: 0 }, [lead])
  && !isEntryPublic({ ...accepted, status: 'pending_review' }, [lead]), 'entry must be accepted and opt in')
assert(!isEntryPublic(accepted, [lead, { ...teammate, under18: 1 }])
  && !isEntryPublic(accepted, [lead, { ...teammate, public_listing_consent: 0 }])
  && !isEntryPublic(accepted, [lead, { ...teammate, disqualified: true }]), 'every confirmed member must be eligible for publication')
assert(isEntryPublic(accepted, [lead, { ...teammate, state: 'invited', public_listing_consent: 0 }]), 'pending invites are outside the confirmed roster')
const listing = publicEntry(accepted, [lead])
assert(!!listing && !('proof_video_key' in listing) && !('reviewer_note' in listing) && !('lead_id' in listing), 'public entry projects only allowlisted fields')
const passportEntries = [
  { entry: accepted, members: [lead] },
  { entry: { ...accepted, id: 'private', week: 3 as const }, members: [{ ...lead, entry_id: 'private', public_listing_consent: 0 as const }] },
  { entry: { ...accepted, id: 'warm-up', week: 0 as const }, members: [{ ...lead, entry_id: 'warm-up' }] },
].map(group => ({
  ...group, stamp: { week: group.entry.week, entry_id: group.entry.id, stamped_at: '2026-12-12T08:00:00Z', on_time: group.entry.week !== 0 },
}))
const passport = publicPassport(maker, passportEntries)
assert(!!passport && passport.stamps.map((stamp) => stamp.entry_id).join(',') === 'warm-up,air' && passport.milestone === 1
  && passport.stickerWeeks.join(',') === '2' && !('phone' in passport)
  && !('email' in passport) && !('clerk_user_id' in passport), 'private on-time entry changes neither public stickers nor the public milestone')
const ownerPassport = ownPassport(maker, passportEntries)
assert(ownerPassport.milestone === 2 && ownerPassport.stickerWeeks.join(',') === '2,3' &&
  ownerPassport.stamps.some(stamp => stamp.entry_id === 'private' && stamp.stamped_at && stamp.on_time),
  'owner passport includes the date and sticker mark from a private stamp')
const ownerWithStates = ownPassport(maker, [
  passportEntries[0]!,
  ...(['rejected', 'pending_review', 'requires_action'] as const).map((status, week) => ({
    entry: { ...accepted, week: [0, 1, 4][week]! as 0 | 1 | 4, status }, members: [lead], stamp: null,
  })),
])
assert(ownerWithStates.helloMaker && ownerWithStates.stamps.length === 1 &&
  ownerWithStates.states.map(({ status }) => status).join(',') === 'accepted,rejected,pending_review,requires_action',
  'the owner sees review states and a rejected warm-up still earns Hello Maker')
const mapOnly = { ...maker, public_listing_consent: 0 as const, map_count_consent: 1 as const }
assert(isParticipantCounted(maker) && isParticipantCounted(mapOnly)
  && !isParticipantCounted({ ...mapOnly, map_count_consent: 0 })
  && !isParticipantCounted({ ...mapOnly, disqualified: true }), 'either opt-in qualifies an eligible participant for district totals')
assert(publicPassport({ ...maker, under18: 1 }, passportEntries) === null
  && publicPassport(mapOnly, passportEntries) === null
  && publicPassport({ ...mapOnly, under18: 1 }, passportEntries) === null
  && publicPassport({ ...maker, disqualified: true }, passportEntries) === null, 'ineligible participants have no public passport')
assert(publicPassport({ ...maker, id: 'unrelated' }, passportEntries)?.stamps.length === 0, 'public passports only include their own entries')

// Only accepted challenge builds earn weekly stickers, regardless of the legacy timing flag.
assert(rewardsFor([]).rewards.length === 0, 'registering alone earns no physical reward')
const warmup = rewardsFor([{ week: 0, status: 'rejected' }])
assert(warmup.helloMaker && warmup.rewards.length === 0 && warmup.acceptedBuilds === 0, 'the warm-up stamps the passport but earns no swag')
const legacyAccepted = { week: 3, status: 'accepted', on_time: 0 } as const
const partial = rewardsFor([accepted, { week: 1, status: 'pending_review' }, legacyAccepted])
assert(partial.acceptedBuilds === 2 && partial.stickerWeeks.join(',') === '2,3' && partial.rewards.includes(REWARDS[1]) && !partial.rewards.includes(REWARDS[2]) && !partial.finisher,
  'all accepted challenge builds earn stickers, including older builds outside the previous weekly window')
const finished = SPRINT.weeks.map(({ id }) => ({ week: id, status: 'accepted' as const }))
for (const { count, badges, stickerWeeks, disqualified } of [
  { count: 0, badges: [], stickerWeeks: '', disqualified: false },
  { count: 1, badges: [0], stickerWeeks: '1', disqualified: false },
  { count: 2, badges: [0, 1], stickerWeeks: '1,2', disqualified: false },
  { count: 3, badges: [0, 1, 2], stickerWeeks: '1,2,3', disqualified: false },
  { count: 4, badges: [0, 1, 2, 3], stickerWeeks: '1,2,3,4', disqualified: false },
  { count: 4, badges: [], stickerWeeks: '', disqualified: true },
]) {
  const rewards = rewardsFor(finished.slice(0, count + 1), disqualified)
  assert(rewards.acceptedBuilds === (disqualified ? 0 : count) &&
    rewards.finisher === (count === 4 && !disqualified) && rewards.stickerWeeks.join(',') === stickerWeeks &&
    rewards.rewards.map(reward => REWARDS.indexOf(reward)).join(',') === badges.join(','),
  `reward thresholds for ${count} accepted builds, disqualified=${disqualified}`)
}

// Passport photos are private, and only real WebP/JPEG bytes are stored, whatever the declared type.
const ascii = (text: string) => [...new TextEncoder().encode(text)]
assert(sniffPhotoType(new Uint8Array([...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WEBPVP8 ')])) === 'image/webp', 'WebP bytes are recognised')
assert(sniffPhotoType(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10])) === 'image/jpeg', 'JPEG bytes are recognised')
assert(sniffPhotoType(new Uint8Array([0x89, ...ascii('PNG\r\n')])) === null
  && sniffPhotoType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')) === null
  && sniffPhotoType(new Uint8Array([...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WAVE')])) === null
  && sniffPhotoType(new Uint8Array([])) === null, 'PNG, SVG, other RIFF files and empty bodies are refused')
assert(!JSON.stringify(publicPassport(maker, [])).includes('photo')
  && !JSON.stringify(ownPassport(maker, [])).includes('photo'), 'passport DTOs never carry the photo')

await testMwmRuntime(assert)

if (failed) {
  console.error(`\n${failed} failed`)
  process.exit(1)
}
console.log('\nAll make-with-makey checks pass')
