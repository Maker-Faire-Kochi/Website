import { DOC_CHECKLIST, HARDWARE_CHECKLIST, MAX_TEAM_SIZE, PROOF_VIDEO, SOFTWARE_CHECKLIST, DEFAULT_SPRINT, isRevealed, weekIsOpen, type Sprint, type WeekId } from './schedule'
import { KERALA_DISTRICTS } from './places'
import { BUILDATHON, BUILD_TYPES, DESIGNATIONS, type RegistrationInput, type RegistrationRow, type SubmissionInput, type SubmissionRow } from './types'
import type { BuildType, ChecklistId, Designation, EntryChecklist, EntryDetails, EntryInput, HardwareCheck, ParticipantDetails, ParticipantInput, ProfileDetails, ProfileInput } from './types'

/** Character caps. The mwm migration carries matching CHECK constraints. */
export const MAX_LEN = {
  name: 120,
  email: 254,
  short: 200,
  url: 500,
  long: 2000,
  handle: 40,
  github: 39,
  title: 100,
  summary: 500,
  proof: 200,
  designationOther: 80,
  organisation: 120,
  phone: 20,
  hardwareReason: 120,
} as const

export const MAX_BOM_INR = 10_000_000

/** `proof/w<week>/<uuid>.<ext>`, the only shape /api/mwm/upload-url hands out. */
export const PROOF_KEY_RE = /^proof\/w[0-4]\/[0-9a-f-]{36}\.(mp4|webm|mov)$/

export const ENTRY_PROOF_KEY_RE = /^proof\/w[0-4]\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(mp4|webm|mov)$/
export const HANDLE_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const buildathonSet = new Set<string>(BUILDATHON.map((o) => o.value))
const districtSet = new Set<string>(KERALA_DISTRICTS)
const checklistSet = new Set<string>(SOFTWARE_CHECKLIST.map((item) => item.id))
const designationSet = new Set<string>(DESIGNATIONS)
const buildTypeSet = new Set<string>(BUILD_TYPES)

export type Result<T> = { ok: true; data: T } | { ok: false; errors: string[] }

const trim = (s: unknown) => (typeof s === 'string' ? s.trim() : '')

function checkEmail(email: string, errors: string[]) {
  if (!email) errors.push('Email is required')
  else if (email.length > MAX_LEN.email || !emailRe.test(email)) errors.push('Enter a valid email')
}

function checkLen(value: string, max: number, label: string, errors: string[]) {
  if (value.length > max) errors.push(`${label} is too long`)
}

export function isHttpsUrl(s: string): boolean {
  try {
    const u = new URL(s)
    return u.protocol === 'https:' && !!u.hostname.includes('.')
  } catch {
    return false
  }
}

export function validateRegistration(raw: Partial<RegistrationInput>): Result<RegistrationRow> {
  const errors: string[] = []
  if (trim(raw.website)) return { ok: false, errors: ['Rejected'] }

  const name = trim(raw.name)
  const email = trim(raw.email).toLowerCase()
  const city = trim(raw.city)
  const team = trim(raw.team)
  const buildathon = trim(raw.buildathon)
  const under18 = raw.under18 === true
  const guardianConsent = raw.guardianConsent === true

  if (!name) errors.push('Name is required')
  checkLen(name, MAX_LEN.name, 'Name', errors)
  checkEmail(email, errors)
  if (!city) errors.push('City is required')
  checkLen(city, MAX_LEN.short, 'City', errors)
  checkLen(team, MAX_LEN.short, 'Team', errors)
  if (!buildathonSet.has(buildathon)) errors.push('Choose a build-a-thon, or online only')
  if (under18 && !guardianConsent) errors.push("Under-18s need a parent or guardian's consent")

  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    data: {
      name, email, city, team: team || null,
      buildathon: buildathon as RegistrationRow['buildathon'],
      under18, guardian_consent: under18 && guardianConsent,
    },
  }
}

/**
 * `now` decides which weeks accept entries; the server passes its own clock,
 * so a visitor's clock can never open a week early.
 */
export function validateSubmission(raw: Partial<SubmissionInput>, now: Date): Result<SubmissionRow> {
  const errors: string[] = []
  if (trim(raw.website)) return { ok: false, errors: ['Rejected'] }

  const email = trim(raw.email).toLowerCase()
  const week = DEFAULT_SPRINT.weeks.find((w) => w.id === raw.week)
  const projectName = trim(raw.projectName)
  const team = trim(raw.team)
  const city = trim(raw.city)
  const projectUrl = trim(raw.projectUrl)
  const demoUrl = trim(raw.demoUrl)
  const bom = raw.bomCostInr
  const proofVideoKey = trim(raw.proofVideoKey)
  const notes = trim(raw.notes)

  checkEmail(email, errors)
  if (!week) errors.push('Choose a challenge week')
  else if (!isRevealed(week, now)) errors.push(`Week ${week.id} has not opened yet`) // never its date
  if (!projectName) errors.push('Project name is required')
  checkLen(projectName, MAX_LEN.short, 'Project name', errors)
  if (!team) errors.push('Team members are required')
  checkLen(team, MAX_LEN.short, 'Team members', errors)
  if (!city) errors.push('City is required')
  checkLen(city, MAX_LEN.short, 'City', errors)
  if (!isHttpsUrl(projectUrl) || projectUrl.length > MAX_LEN.url) errors.push('Project page must be an https:// link')
  if (!isHttpsUrl(demoUrl) || demoUrl.length > MAX_LEN.url) errors.push('Demo video must be an https:// link')
  if (typeof bom !== 'number' || !Number.isInteger(bom) || bom < 0 || bom > MAX_BOM_INR) {
    errors.push('Total BOM cost must be a whole number of rupees')
  }
  if (proofVideoKey && (!PROOF_KEY_RE.test(proofVideoKey) || (week && !proofVideoKey.startsWith(`proof/w${week.id}/`)))) {
    errors.push('The proof video upload is not valid; upload it again')
  }
  if (raw.aiDisclosed !== true) errors.push('Confirm your write-up discloses any AI use')
  checkLen(notes, MAX_LEN.long, 'Notes', errors)

  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    data: {
      email, week: week!.id as WeekId, project_name: projectName, team, city,
      project_url: projectUrl, demo_url: demoUrl, bom_cost_inr: bom as number,
      proof_video_key: proofVideoKey || null, ai_disclosed: true,
      consent_feature: raw.consentFeature === true, notes: notes || null,
    },
  }
}

export interface UploadRequest {
  email: string
  week: WeekId
  size: number
  contentType: string
}

export function validateUploadRequest(raw: Partial<UploadRequest>, now: Date): Result<UploadRequest & { ext: string }> {
  const errors: string[] = []
  const email = trim(raw.email).toLowerCase()
  checkEmail(email, errors)
  const week = DEFAULT_SPRINT.weeks.find((w) => w.id === raw.week)
  if (!week || !isRevealed(week, now)) errors.push('Choose an open challenge week')
  const ext = PROOF_VIDEO.types[trim(raw.contentType)]
  if (!ext) errors.push('Upload an MP4, WebM or MOV video')
  const size = raw.size
  if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) errors.push('The file is empty')
  else if (size > PROOF_VIDEO.maxBytes) errors.push('The video is over 500 MB')
  if (errors.length) return { ok: false, errors }
  return { ok: true, data: { email, week: week!.id, size: size as number, contentType: trim(raw.contentType), ext: ext! } }
}

function checkText(value: string, min: number, max: number, label: string, errors: string[]) {
  const length = [...value].length
  if (value.includes('\0')) errors.push(`${label} contains an invalid character`)
  else if (length < min) errors.push(`${label} must be at least ${min} characters`)
  else if (length > max) errors.push(`${label} is too long`)
}

export function needsOrganisation(designation: string) {
  return designation === 'student' || designation === 'professional' || designation === 'educator'
}

export function validateProfile(raw: Partial<ProfileInput> | null): Result<ProfileDetails> {
  raw ??= {}
  const errors: string[] = []
  const city = trim(raw.city)
  const district = trim(raw.district)
  const buildathon = trim(raw.buildathon)
  const designation = trim(raw.designation)
  const other = designation === 'other' ? trim(raw.designation_other) : ''
  const organisation = trim(raw.organisation)
  const phone = trim(raw.phone)

  checkText(city, 1, MAX_LEN.short, 'City', errors)
  if (!districtSet.has(district)) errors.push('Choose a district, or Elsewhere')
  if (!buildathonSet.has(buildathon)) errors.push('Choose a build-a-thon, or online only')
  if (!designationSet.has(designation)) errors.push('Choose a designation')
  if (designation === 'other') checkText(other, 1, MAX_LEN.designationOther, 'Other designation', errors)
  checkText(organisation, Number(needsOrganisation(designation)), MAX_LEN.organisation, 'Organisation', errors)
  if (phone && (phone.length > MAX_LEN.phone || !/^\+?[0-9 ]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/[+ ]/g, '')))) {
    errors.push('Enter a valid WhatsApp phone number with 7–15 digits')
  }
  if (errors.length) return { ok: false, errors }
  return { ok: true, data: {
    city, district: district as ProfileDetails['district'], buildathon: buildathon as ProfileDetails['buildathon'],
    designation: designation as Designation, designation_other: other || null, organisation: organisation || null, phone: phone || null,
  } }
}

export function validateParticipant(raw: Partial<ParticipantInput> | null): Result<ParticipantDetails> {
  raw ??= {}
  if (trim(raw.website)) return { ok: false, errors: ['Rejected'] }
  const profile = validateProfile(raw)
  const errors = profile.ok ? [] : profile.errors
  const name = trim(raw.name)
  const github = trim(raw.github_username)
  const under18 = raw.under18 === true
  const guardianConsent = raw.guardian_consent === true

  checkText(name, 1, MAX_LEN.name, 'Name', errors)
  if (github.length > MAX_LEN.github || (github && !/^[A-Za-z0-9-]+$/.test(github))) errors.push('Enter a valid GitHub username')
  if (typeof raw.under18 !== 'boolean') errors.push('Confirm whether you are under 18')
  if (under18 && !guardianConsent) errors.push("Under-18s need a parent or guardian's consent")

  if (!profile.ok || errors.length) return { ok: false, errors }
  return {
    ok: true,
    data: {
      ...profile.data, name, github_username: github || null,
      under18, guardian_consent: under18 && guardianConsent,
      public_listing_consent: !under18 && raw.public_listing_consent === true,
      map_count_consent: raw.map_count_consent === true, feature_consent: raw.feature_consent === true,
    },
  }
}

export function githubRepository(value: string) {
  if (value.length > MAX_LEN.url || /[\\\s\x00-\x1f\x7f]/.test(value)) return null
  const match = /^https:\/\/github\.com\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9._-]+)(?=[/?#]|$)/i.exec(value)
  if (!match) return null
  const owner = match[1]!
  const pathRepo = match[2]!
  const repo = pathRepo.replace(/\.git$/i, '')
  if (owner.length > MAX_LEN.github || !repo || repo.length > 100 || repo === '.' || repo === '..' || /\.git$/i.test(repo)) return null
  const url = new URL(value)
  // URL parsing resolves dot segments. Require it to still point at the same repository.
  if (!url.pathname.startsWith(`/${owner}/${pathRepo}/`) && url.pathname !== `/${owner}/${pathRepo}`) return null
  const tail = url.pathname.slice(owner.length + pathRepo.length + 2)
  const normalized = `https://github.com/${owner}/${repo}${tail}${url.search}${url.hash}`
  return normalized.length <= MAX_LEN.url ? { owner, repo, url: normalized } : null
}

function validateChecklist(raw: unknown, hardware: boolean, errors: string[]): EntryChecklist {
  if (!Array.isArray(raw) || raw.length > (hardware ? DOC_CHECKLIST : SOFTWARE_CHECKLIST).length) {
    errors.push('Choose valid documentation checklist items')
    return []
  }
  const items = new Set<ChecklistId>()
  const checks = new Map<string, HardwareCheck>()
  for (const item of raw) {
    if (typeof item === 'string' && checklistSet.has(item)) {
      items.add(item as ChecklistId)
      continue
    }
    const spec = hardware && item && typeof item === 'object' && HARDWARE_CHECKLIST.find(({ id }) => id === item.id)
    if (!spec || checks.has(spec.id) || (item.state !== 'included' && !(spec.allowNA && item.state === 'not_applicable'))) {
      errors.push('Choose valid documentation checklist items')
      continue
    }
    const reason = trim(item.reason)
    if (item.state === 'not_applicable') checkText(reason, 1, MAX_LEN.hardwareReason, spec.section + ' reason', errors)
    checks.set(spec.id, item.state === 'included'
      ? { id: spec.id, state: 'included' } : { id: spec.id, state: 'not_applicable', reason })
  }
  if (hardware) for (const { id, section } of HARDWARE_CHECKLIST) {
    if (!checks.has(id)) errors.push(`Complete the hardware checklist for ${section.toLowerCase()}`)
  }
  return [...items, ...checks.values()]
}

export function validInviteHandles(raw: unknown, maxHandles = MAX_TEAM_SIZE - 1) {
  if (raw === undefined) return []
  if (!Array.isArray(raw) || raw.length > maxHandles) return null
  const handles = raw.map((handle) => trim(handle).toLowerCase())
  return handles.every((handle) => HANDLE_RE.test(handle)) && new Set(handles).size === handles.length ? handles : null
}

/** The server supplies its clock and the schedule from D1, and checks invite eligibility and proof ownership before writing. */
export function validateEntry(
  raw: Partial<EntryInput> | null, now: Date, { weeks, deadline }: Sprint,
): Result<EntryDetails & { build_type: BuildType, checklist: EntryChecklist, invite_handles: string[] }> {
  raw ??= {}
  const errors: string[] = []
  if (trim(raw.website)) return { ok: false, errors: ['Rejected'] }

  const week = weeks.find((w) => w.id === raw.week)
  const teamName = trim(raw.team_name)
  const title = trim(raw.project_title)
  const summary = trim(raw.summary)
  const repo = githubRepository(trim(raw.repo_url))
  const buildType = trim(raw.build_type)
  const demoUrl = trim(raw.demo_url)
  const videoUrl = trim(raw.video_url)
  const proofKey = trim(raw.proof_video_key)
  const bom = raw.bom_cost_inr
  const aiUsed = raw.ai_used === true
  const disclosure = aiUsed ? trim(raw.ai_disclosure) : ''
  const checklist = validateChecklist(raw.checklist, buildType === 'hardware' || buildType === 'both', errors)
  const handles = validInviteHandles(raw.invite_handles)

  if (!week || !weekIsOpen(week, now, deadline)) errors.push('Choose an open challenge week')
  checkText(teamName, 1, MAX_LEN.short, 'Team name', errors)
  checkText(title, 3, MAX_LEN.title, 'Project title', errors)
  checkText(summary, 20, MAX_LEN.summary, 'Summary', errors)
  if (!repo) errors.push('Enter an https://github.com/owner/repo link')
  if (!buildTypeSet.has(buildType)) errors.push('Choose a build type')
  for (const [label, url] of [
    ['Demo', demoUrl], ['Video', videoUrl],
  ] as const) {
    if (url) {
      if (!isHttpsUrl(url)) errors.push(`${label} must be an https:// link`)
      checkText(url, 1, MAX_LEN.url, label, errors)
    }
  }
  if (week && week.id !== 0 && !videoUrl) errors.push('Video link is required for challenge builds')
  if (proofKey && (proofKey.length > MAX_LEN.proof || !ENTRY_PROOF_KEY_RE.test(proofKey)
    || (week && !proofKey.startsWith(`proof/w${week.id}/`)))) {
    errors.push('The proof video upload is not valid; upload it again')
  }
  if (typeof bom !== 'number' || !Number.isInteger(bom) || bom < 0 || bom > MAX_BOM_INR) {
    errors.push('Total BOM cost must be a whole number of rupees')
  }
  if (typeof raw.ai_used !== 'boolean') errors.push('Confirm whether you used AI')
  if (aiUsed) checkText(disclosure, 1, MAX_LEN.long, 'AI disclosure', errors)
  if (!handles) errors.push('Invite one teammate by passport handle')

  if (!repo || !handles || errors.length) return { ok: false, errors }
  return {
    ok: true,
    data: {
      week: week!.id, build_type: buildType as BuildType, team_name: teamName, project_title: title, summary, repo_url: repo.url,
      demo_url: demoUrl || null, video_url: videoUrl || null, proof_video_key: proofKey || null, bom_cost_inr: bom as number,
      ai_used: aiUsed, ai_disclosure: disclosure || null,
      feature_consent: raw.feature_consent === true, public_listing_consent: raw.public_listing_consent === true,
      checklist, invite_handles: handles,
    },
  }
}

/** `random` supplies values in [0, 1). D1's UNIQUE constraints arbitrate collisions. */
function randomSuffix(random: () => number, alphabet: string, length: number): string {
  return Array.from({ length }, () => alphabet.charAt(Math.floor(random() * alphabet.length))).join('')
}

export function generateHandle(name: string, random: () => number): string {
  const slug = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, MAX_LEN.handle - 7).replace(/-$/, '')
  return `${slug || 'maker'}-${randomSuffix(random, '0123456789abcdefghijklmnopqrstuvwxyz', 6)}`
}

export function generatePassportNumber(random: () => number): string {
  return `MWM-27-${randomSuffix(random, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 5)}`
}
