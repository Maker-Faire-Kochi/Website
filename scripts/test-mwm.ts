import { currentPhase, DOC_CHECKLIST, FINAL_DEADLINE, HARDWARE_CHECKLIST, isOnTime, REGISTRATION_OPENS, registrationIsOpen, REWARDS, WEEKS, weekIsOpen } from '../shared/mwm/schedule'
import { generateHandle, generatePassportNumber, githubRepository, HANDLE_RE, validateEntry, validateParticipant, validateRegistration, validateSubmission, validateUploadRequest } from '../shared/mwm/validate'
import { registrationGoogleBody, submissionGoogleBody } from '../shared/mwm/googleForm'
import { isEntryPublic, isParticipantCounted, ownPassport, publicEntry, publicPassport } from '../shared/mwm/publish'
import { rewardsFor } from '../shared/mwm/rewards'
import type { EntryInput, EntryRow, HardwareCheck, ParticipantInput, ParticipantRow } from '../shared/mwm/types'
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
const [w0, w1, w2, , w4] = WEEKS as [typeof WEEKS[0], typeof WEEKS[0], typeof WEEKS[0], typeof WEEKS[0], typeof WEEKS[0]]

// Schedule shape: Tuesdays, Monday deadlines, one week apart.
for (const w of WEEKS.slice(1)) {
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Asia/Kolkata' })
  assert(day.format(w.opens) === 'Tue', `week ${w.id} drops on a Tuesday (IST)`)
  const lastHalfSecond = new Date(w.onTimeEnds!.getTime() - 500)
  assert(day.format(lastHalfSecond) === 'Mon', `week ${w.id} includes the whole of Monday (IST)`)
  assert(w.onTimeEnds!.getTime() - w.opens.getTime() === 7 * 864e5
    && isOnTime(w, lastHalfSecond) && !isOnTime(w, w.onTimeEnds!), `week ${w.id} has an exclusive 7-day window`)
}

// Phases at the edges.
assert(currentPhase(ist('2026-11-27T23:59:59')).kind === 'before', 'before kick-off')
const p0 = currentPhase(ist('2026-11-28T00:00:00'))
assert(p0.kind === 'week' && p0.week.id === 0 && p0.next?.id === 1, 'kick-off is week 0, next week 1')
const p1 = currentPhase(ist('2026-12-07T23:59:59.500'))
assert(p1.kind === 'week' && p1.week.id === 1, 'last second of week 1 is week 1')
const p2 = currentPhase(ist('2026-12-08T00:00:00'))
assert(p2.kind === 'week' && p2.week.id === 2, 'Tue 8 Dec 00:00 IST is week 2')
// 7 Dec 18:30 UTC is 8 Dec 00:00 IST: time zone must not shift the boundary.
const p2utc = currentPhase(new Date('2026-12-07T18:30:00Z'))
assert(p2utc.kind === 'week' && p2utc.week.id === 2, 'UTC instant maps to IST week 2')
assert(currentPhase(ist('2026-12-29T00:00:00')).kind === 'catchup', 'catch-up after week 4')
assert(currentPhase(ist('2027-01-03T23:59:59.500')).kind === 'catchup', 'final second still catch-up')
assert(currentPhase(ist('2027-01-04T00:00:00')).kind === 'judging', 'judging after final deadline')
assert(currentPhase(ist('2027-01-18T00:00:00')).kind === 'announced', 'winners announced 18 Jan')

// On time.
assert(isOnTime(w1, ist('2026-12-07T23:59:59.500')), 'week 1 on time at Mon 23:59:59.500')
assert(!isOnTime(w1, ist('2026-12-08T00:00:00')), 'week 1 late at Tue 00:00')
assert(!isOnTime(w0, ist('2026-11-28T12:00:00')), 'week 0 is never on time (no window)')
const finalHalfSecond = ist('2027-01-03T23:59:59.500')
assert(weekIsOpen(w4, finalHalfSecond) && !weekIsOpen(w4, FINAL_DEADLINE), 'submissions close at the exclusive final deadline')
assert(!weekIsOpen(w2, ist('2026-12-07T23:59:59')), 'week 2 not open before its drop')

// Registration.
assert(!registrationIsOpen(new Date(REGISTRATION_OPENS.getTime() - 1)) && registrationIsOpen(REGISTRATION_OPENS)
  && registrationIsOpen(finalHalfSecond) && !registrationIsOpen(FINAL_DEADLINE), 'registration includes the opening instant and excludes the deadline')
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
const now = ist('2026-12-10T12:00:00')
const key = 'proof/w2/0b7e7c1e-5f2a-4c7e-9d3b-1a2b3c4d5e6f.mp4'
const sub = {
  email: 'ada@example.com', week: 2 as const, projectName: 'Air box', team: 'Ada', city: 'Kochi',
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
assert(!validateSubmission({ ...sub, proofVideoKey: 'proof/w1/0b7e7c1e-5f2a-4c7e-9d3b-1a2b3c4d5e6f.mp4' }, now).ok, 'proof key from another week rejected')
assert(!validateSubmission({ ...sub, proofVideoKey: '../secrets.mp4' }, now).ok, 'arbitrary proof key rejected')
assert(validateSubmission({ ...sub, proofVideoKey: '' }, now).ok, 'proof video optional')
assert(!validateSubmission({ ...sub, week: 7 as never }, now).ok, 'unknown week rejected')

// Upload request.
assert(validateUploadRequest({ email: 'a@b.co', week: 2, size: 10, contentType: 'video/mp4' }, now).ok, 'valid upload request')
assert(!validateUploadRequest({ email: 'a@b.co', week: 2, size: 501 * 1024 * 1024, contentType: 'video/mp4' }, now).ok, 'over 500 MB rejected')
assert(!validateUploadRequest({ email: 'a@b.co', week: 2, size: 10, contentType: 'image/png' }, now).ok, 'non-video rejected')
assert(!validateUploadRequest({ email: 'a@b.co', week: 4, size: 10, contentType: 'video/mp4' }, now).ok, 'upload for unopened week rejected')

// Google bodies carry the labels, not the internal values.
if (r.ok) assert(registrationGoogleBody(r.data).get('entry.0000000004') === 'Kochi', 'build-a-thon label sent to Google')
if (s.ok) assert(submissionGoogleBody(s.data).get('entry.0000000011') === 'Week 2', 'week label sent to Google')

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
  week: 2, team_name: 'Air Makers', project_title: 'Air box', summary: 'A box that measures indoor air quality.',
  repo_url: 'https://github.com/ada-maker/air_2.git/tree/main#readme', build_type: 'software',
  proof_video_key: entryProof, bom_cost_inr: 2400, ai_used: false,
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
assert(!validateEntry({ ...build, invite_handles: ['ada', 'ADA'] }, now).ok
  && !validateEntry({ ...build, invite_handles: ['ada', 'bob', 'eve', 'dan'] }, now).ok, 'invites are unique and capped at three')
assert(!validateEntry({ ...build, proof_video_key: key }, now).ok
  && !validateEntry({ ...build, proof_video_key: entryProof.replace('/w2/', '/w1/') }, now).ok, 'new proof keys carry the target and matching week')
assert(validateEntry({ ...build, bom_cost_inr: 10_000_000 }, finalHalfSecond).ok
  && !validateEntry({ ...build, bom_cost_inr: 10_000_001 }, now).ok
  && !validateEntry(build, FINAL_DEADLINE).ok, 'new entry BOM cap and final-deadline boundary')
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

// Rewards use the first submission's on-time flag, and only weeks 1–4 count toward finishing.
assert(rewardsFor([]).rewards[0] === REWARDS[0], 'registration earns the starter badge')
const warmup = rewardsFor([{ week: 0, status: 'rejected', on_time: 0 }])
assert(warmup.helloMaker && warmup.rewards.includes(REWARDS[1]) && warmup.acceptedBuilds === 0, 'a submitted warm-up earns Hello Maker regardless of review')
const partial = rewardsFor([accepted, { week: 1, status: 'pending_review', on_time: 1 }, { week: 3, status: 'accepted', on_time: 0 }])
assert(partial.acceptedBuilds === 2 && partial.stickerWeeks.join(',') === '2' && partial.rewards.includes(REWARDS[4]) && !partial.finisher,
  'late accepted builds count toward milestones, and only on-time accepted builds earn stickers')
const finished = WEEKS.map(({ id }) => ({ week: id, status: 'accepted' as const, on_time: 1 as const }))
for (const { count, badges, stickerWeeks, disqualified } of [
  { count: 0, badges: [0, 1], stickerWeeks: '', disqualified: false },
  { count: 1, badges: [0, 1, 3], stickerWeeks: '1', disqualified: false },
  { count: 2, badges: [0, 1, 3, 4], stickerWeeks: '1,2', disqualified: false },
  { count: 3, badges: [0, 1, 3, 4], stickerWeeks: '1,2,3', disqualified: false },
  { count: 4, badges: [0, 1, 3, 4, 5], stickerWeeks: '1,2,3,4', disqualified: false },
  { count: 4, badges: [], stickerWeeks: '', disqualified: true },
]) {
  const rewards = rewardsFor(finished.slice(0, count + 1), disqualified)
  assert(rewards.acceptedBuilds === (disqualified ? 0 : count) &&
    rewards.finisher === (count === 4 && !disqualified) && rewards.stickerWeeks.join(',') === stickerWeeks &&
    rewards.rewards.filter(reward => !('week' in reward)).map(reward => REWARDS.indexOf(reward)).join(',') === badges.join(','),
  `reward thresholds for ${count} accepted builds, disqualified=${disqualified}`)
}

await testMwmRuntime(assert)

if (failed) {
  console.error(`\n${failed} failed`)
  process.exit(1)
}
console.log('\nAll make-with-makey checks pass')
