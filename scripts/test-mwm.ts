import { BUILD_DAYS, currentPhase, DOC_CHECKLIST, FINAL_DEADLINE, HARDWARE_CHECKLIST, isOnTime, REGISTRATION_OPENS, registrationIsOpen, REWARDS, WEEKS, weekIsOpen } from '../shared/mwm/schedule'
import { generateHandle, generatePassportNumber, githubRepository, HANDLE_RE, validateEntry, validateParticipant, validateRegistration, validateSubmission, validateUploadRequest } from '../shared/mwm/validate'
import { registrationGoogleBody, submissionGoogleBody } from '../shared/mwm/googleForm'
import { isEntryPublic, isParticipantCounted, ownPassport, publicEntry, publicPassport } from '../shared/mwm/publish'
import { rewardsFor } from '../shared/mwm/rewards'
import { isOwnPhotoKey, PASSPORT_PHOTO, photoKeyPrefix, validatePhotoUpload } from '../shared/mwm/photo'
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

// Every Monday drop remains open through the final minute in IST.
const drops = ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11']
const finalHalfSecond = ist('2027-01-20T23:59:59.500')
assert(FINAL_DEADLINE.toISOString() === '2027-01-20T18:30:00.000Z', 'deadline is 21 Jan midnight IST')
for (const [index, week] of WEEKS.entries()) {
  const opens = ist(drops[index] + 'T00:00:00')
  assert(+week.opens === +opens && !weekIsOpen(week, new Date(+opens - 1)) && weekIsOpen(week, opens),
    `week ${week.id} opens at midnight IST on ${drops[index]}`)
  assert(weekIsOpen(week, finalHalfSecond) && !weekIsOpen(week, FINAL_DEADLINE),
    `week ${week.id} accepts builds until the shared deadline`)
  assert(isOnTime(week, finalHalfSecond) === (week.id !== 0), `week ${week.id} uses the shared deadline for the legacy timing flag`)
  const preview = mwmChallenge(week, new Date(+opens - 1))
  const released = mwmChallenge(week, opens)
  assert(Object.keys(preview).sort().join(',') === 'dropsAt,id,label' && 'mustHave' in released,
    `week ${week.id} releases its requirements only at the scheduled instant`)
}
assert(BUILD_DAYS.map(({ iso }) => iso).join(',') === '2026-12-14,2026-12-26,2027-01-02,2027-01-09,2027-01-16',
  'kick-off and Maker Corners dates match the brief')
assert(currentPhase(ist('2026-12-13T23:59:59')).kind === 'before', 'before kick-off')
const p0 = currentPhase(ist('2026-12-14T00:00:00'))
assert(p0.kind === 'week' && p0.week.id === 0 && p0.next?.id === 1, 'kick-off is week 0, next week 1')
const p2 = currentPhase(new Date('2026-12-27T18:30:00Z'))
assert(p2.kind === 'week' && p2.week.id === 2, 'UTC instant maps to the week 2 drop in IST')
const p4 = currentPhase(finalHalfSecond)
assert(p4.kind === 'week' && p4.week.id === 4, 'week 4 remains current to the deadline')
assert(currentPhase(FINAL_DEADLINE).kind === 'judging'
  && currentPhase(ist('2027-01-31T00:00:00')).kind === 'judging', 'no announcement scheduled without a confirmed date')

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
const now = ist('2026-12-30T12:00:00')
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
const finished = WEEKS.map(({ id }) => ({ week: id, status: 'accepted' as const }))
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

// Passport photos are private: type/size caps, own-folder keys, and never in a public DTO.
const photoOwner = '00000000-0000-4000-8000-000000000001'
const photoKey = `${photoKeyPrefix(photoOwner)}00000000-0000-4000-8000-000000000002.webp`
assert(validatePhotoUpload({ contentType: 'image/webp', size: 1 }).ok
  && validatePhotoUpload({ contentType: 'image/jpeg', size: PASSPORT_PHOTO.maxBytes }).ok, 'WebP and JPEG photos up to 2 MB pass')
assert(!validatePhotoUpload({ contentType: 'image/png', size: 10 }).ok && !validatePhotoUpload({ contentType: 'image/heic', size: 10 }).ok
  && !validatePhotoUpload({ contentType: 'image/svg+xml', size: 10 }).ok, 'only re-encoded WebP/JPEG uploads are accepted')
assert(!validatePhotoUpload({ contentType: 'image/webp', size: PASSPORT_PHOTO.maxBytes + 1 }).ok
  && !validatePhotoUpload({ contentType: 'image/webp', size: 0 }).ok && !validatePhotoUpload({ contentType: 'image/webp', size: 1.5 }).ok
  && !validatePhotoUpload(null).ok, 'oversized, empty, fractional and missing photo uploads are rejected')
assert(validatePhotoUpload({ contentType: 'image/jpeg', size: 5 }).ok && (validatePhotoUpload({ contentType: 'image/jpeg', size: 5 }) as { data: { ext: string } }).data.ext === 'jpg',
  'JPEG photos are stored as .jpg')
assert(isOwnPhotoKey(photoKey, photoOwner), 'own photo key accepted')
assert(!isOwnPhotoKey(photoKey, '00000000-0000-4000-8000-000000000003'), 'another participant\'s photo key rejected')
assert(!isOwnPhotoKey(`${photoKeyPrefix(photoOwner)}../x.webp`, photoOwner)
  && !isOwnPhotoKey(`${photoKeyPrefix(photoOwner)}00000000-0000-4000-8000-000000000002.png`, photoOwner)
  && !isOwnPhotoKey(`proof/w1/${photoOwner}/00000000-0000-4000-8000-000000000002.webp`, photoOwner)
  && !isOwnPhotoKey(42, photoOwner), 'traversal, wrong extension, wrong prefix and non-string keys rejected')
assert(!JSON.stringify(publicPassport(maker, [])).includes('photo')
  && !JSON.stringify(ownPassport(maker, [])).includes('photo'), 'passport DTOs never carry the photo')

await testMwmRuntime(assert)

if (failed) {
  console.error(`\n${failed} failed`)
  process.exit(1)
}
console.log('\nAll make-with-makey checks pass')
