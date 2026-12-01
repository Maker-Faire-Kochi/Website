import {
  BUILD_ATHON_PREFS,
  DOCUMENTATION_CHECKLIST,
  KERALA_DISTRICTS,
  type BuildAthonPref,
  type KeralaDistrict,
} from './constants'
import type { SprintRegistrationPayload, SprintSubmissionPayload } from './types'

const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/
const GITHUB_REPO_URL_RE = /^https:\/\/github\.com\/([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?)\/([a-zA-Z0-9._-]{1,100})\/?$/

const DISTRICT_SET = new Set<string>(KERALA_DISTRICTS)
const BUILD_PREF_SET = new Set<string>(BUILD_ATHON_PREFS.map(b => b.value))
const CHECKLIST_ID_SET = new Set<string>(DOCUMENTATION_CHECKLIST.map(c => c.id))

export interface ValidationFailure {
  ok: false
  errors: Record<string, string>
}

export interface ValidationSuccess<T> {
  ok: true
  data: T
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure

/** Collapse runs of whitespace and trim ends. */
export function normalizeSpace(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.replace(/\s+/g, ' ').trim()
}

export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS_RE.test(value)
}

export function rejectUnexpectedKeys(
  raw: Record<string, unknown>,
  allowed: readonly string[],
): string | null {
  const allowSet = new Set(allowed)
  for (const k of Object.keys(raw)) {
    if (!allowSet.has(k)) return k
  }
  return null
}

/**
 * Strictly validate a GitHub repository URL: https://github.com/{owner}/{repo}
 * Rejects .git suffixes, subpaths, query strings, fragments, and non-GitHub hosts.
 */
export function parseGithubRepoUrl(raw: unknown): { owner: string, repo: string, canonicalUrl: string } | null {
  const s = normalizeSpace(raw)
  if (!s || s.length > 240 || hasControlChars(s)) return null
  const m = GITHUB_REPO_URL_RE.exec(s)
  if (!m) return null
  const owner = m[1]!
  const repo = m[2]!
  if (repo === '.' || repo === '..' || repo.endsWith('.git')) return null
  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  }
}

/**
 * Validate an external HTTPS URL (demo or video link).
 * Rejects non-HTTPS, credentials in URL, localhost, IPv4/IPv6 literals, and control chars.
 */
export function validateSafeHttpsUrl(raw: unknown): string | null {
  const s = normalizeSpace(raw)
  if (!s || s.length > 500 || hasControlChars(s)) return null
  let parsed: URL
  try {
    parsed = new URL(s)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password) return null
  const host = parsed.hostname.toLowerCase()
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null
  // Reject IPv4 and IPv6 literals
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[') || host.includes(':')) return null
  if (!host.includes('.') || host.startsWith('.') || host.endsWith('.')) return null
  return parsed.toString()
}

export function validateGithubUsername(raw: unknown): string | null {
  const s = normalizeSpace(raw).replace(/^@/, '')
  if (!s || hasControlChars(s)) return null
  if (!GITHUB_USERNAME_RE.test(s)) return null
  return s
}

const REG_ALLOWED_KEYS = [
  'name',
  'email',
  'githubUsername',
  'city',
  'district',
  'teamType',
  'teamName',
  'partnerGithubUsername',
  'buildAthonPref',
  'publicListingConsent',
  'featureConsent',
  'privacyAcknowledged',
] as const

export function validateRegistration(rawInput: unknown): ValidationResult<SprintRegistrationPayload> {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, errors: { form: 'Invalid registration payload.' } }
  }
  const raw = rawInput as Record<string, unknown>
  const extra = rejectUnexpectedKeys(raw, REG_ALLOWED_KEYS)
  if (extra) {
    return { ok: false, errors: { form: `Unexpected field: ${extra}` } }
  }

  const errors: Record<string, string> = {}

  const name = normalizeSpace(raw.name)
  if (!name || name.length < 2 || name.length > 100 || hasControlChars(name)) {
    errors.name = 'Enter your name (2–100 characters).'
  }

  const email = normalizeSpace(raw.email).toLowerCase()
  if (!email || email.length > 160 || !EMAIL_RE.test(email) || hasControlChars(email)) {
    errors.email = 'Enter a valid email address.'
  }

  const githubUsername = validateGithubUsername(raw.githubUsername)
  if (!githubUsername) {
    errors.githubUsername = 'Enter your valid GitHub username.'
  }

  const city = normalizeSpace(raw.city)
  if (!city || city.length < 2 || city.length > 80 || hasControlChars(city)) {
    errors.city = 'Enter your city or town (2–80 characters).'
  }

  const district = normalizeSpace(raw.district)
  if (!DISTRICT_SET.has(district)) {
    errors.district = 'Select a valid district.'
  }

  const teamType = raw.teamType === 'duo' ? 'duo' : raw.teamType === 'solo' ? 'solo' : null
  if (!teamType) {
    errors.teamType = 'Select solo or duo.'
  }

  let teamName: string | undefined
  let partnerGithubUsername: string | undefined
  if (teamType === 'duo') {
    const tn = normalizeSpace(raw.teamName)
    if (!tn || tn.length < 2 || tn.length > 60 || hasControlChars(tn)) {
      errors.teamName = 'Enter a team name (2–60 characters).'
    } else {
      teamName = tn
    }
    const partner = validateGithubUsername(raw.partnerGithubUsername)
    if (!partner) {
      errors.partnerGithubUsername = 'Enter your partner’s valid GitHub username.'
    } else {
      partnerGithubUsername = partner
    }
  }

  const buildAthonPref = normalizeSpace(raw.buildAthonPref)
  if (!BUILD_PREF_SET.has(buildAthonPref)) {
    errors.buildAthonPref = 'Select your Build-a-thon preference.'
  }

  if (typeof raw.publicListingConsent !== 'boolean') {
    errors.publicListingConsent = 'Invalid consent value.'
  }
  if (typeof raw.featureConsent !== 'boolean') {
    errors.featureConsent = 'Invalid consent value.'
  }
  if (raw.privacyAcknowledged !== true) {
    errors.privacyAcknowledged = 'Please acknowledge the privacy notice to register.'
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    data: {
      name,
      email,
      githubUsername: githubUsername!,
      city,
      district: district as KeralaDistrict,
      teamType: teamType!,
      teamName,
      partnerGithubUsername,
      buildAthonPref: buildAthonPref as BuildAthonPref,
      publicListingConsent: Boolean(raw.publicListingConsent),
      featureConsent: Boolean(raw.featureConsent),
      privacyAcknowledged: true,
    },
  }
}

const SUB_ALLOWED_KEYS = [
  'week',
  'projectTitle',
  'summary',
  'repoUrl',
  'liveDemoUrl',
  'videoUrl',
  'partnerGithubUsername',
  'bomCostInr',
  'featureConsent',
  'publicListingConsent',
  'checklistConfirmed',
  'aiUsed',
  'aiDisclosure',
] as const

export function validateSubmission(rawInput: unknown): ValidationResult<SprintSubmissionPayload> {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, errors: { form: 'Invalid submission payload.' } }
  }
  const raw = rawInput as Record<string, unknown>
  const extra = rejectUnexpectedKeys(raw, SUB_ALLOWED_KEYS)
  if (extra) {
    return { ok: false, errors: { form: `Unexpected field: ${extra}` } }
  }

  const errors: Record<string, string> = {}

  const weekNum = typeof raw.week === 'number' ? raw.week : Number(raw.week)
  if (!Number.isInteger(weekNum) || weekNum < 0 || weekNum > 4) {
    errors.week = 'Select a valid challenge week (0–4).'
  }

  const projectTitle = normalizeSpace(raw.projectTitle)
  if (!projectTitle || projectTitle.length < 3 || projectTitle.length > 100 || hasControlChars(projectTitle)) {
    errors.projectTitle = 'Enter a project title (3–100 characters).'
  }

  const summary = normalizeSpace(raw.summary)
  if (!summary || summary.length < 20 || summary.length > 500 || hasControlChars(summary)) {
    errors.summary = 'Enter a project summary (20–500 characters).'
  }

  const parsedRepo = parseGithubRepoUrl(raw.repoUrl)
  if (!parsedRepo) {
    errors.repoUrl = 'Repository link must strictly match https://github.com/{owner}/{repo}.'
  }

  let liveDemoUrl: string | undefined
  const rawLive = normalizeSpace(raw.liveDemoUrl)
  if (rawLive) {
    const validLive = validateSafeHttpsUrl(rawLive)
    if (!validLive) {
      errors.liveDemoUrl = 'Live demo link must be a valid HTTPS URL.'
    } else {
      liveDemoUrl = validLive
    }
  }

  const videoUrl = validateSafeHttpsUrl(raw.videoUrl)
  if (!videoUrl) {
    errors.videoUrl = 'Working demo video link must be a valid HTTPS URL.'
  }

  let partnerGithubUsername: string | undefined
  const rawPartner = normalizeSpace(raw.partnerGithubUsername)
  if (rawPartner) {
    const validPartner = validateGithubUsername(rawPartner)
    if (!validPartner) {
      errors.partnerGithubUsername = 'Partner GitHub username is invalid.'
    } else {
      partnerGithubUsername = validPartner
    }
  }

  const bomCostInr = typeof raw.bomCostInr === 'number' ? raw.bomCostInr : Number(raw.bomCostInr)
  if (!Number.isFinite(bomCostInr) || bomCostInr < 0 || bomCostInr > 10_000_000) {
    errors.bomCostInr = 'Enter a valid BOM cost in INR (0 or more).'
  }

  if (typeof raw.featureConsent !== 'boolean') {
    errors.featureConsent = 'Invalid feature permission value.'
  }
  if (typeof raw.publicListingConsent !== 'boolean') {
    errors.publicListingConsent = 'Invalid public listing consent value.'
  }

  if (!Array.isArray(raw.checklistConfirmed)) {
    errors.checklistConfirmed = 'Documentation checklist must be provided.'
  } else {
    const cleanChecklist = Array.from(new Set(raw.checklistConfirmed.filter(
      (id): id is string => typeof id === 'string' && CHECKLIST_ID_SET.has(id),
    )))
    if (cleanChecklist.length < DOCUMENTATION_CHECKLIST.length) {
      errors.checklistConfirmed = 'Confirm all 10 required documentation sections are in your README.'
    }
  }

  if (typeof raw.aiUsed !== 'boolean') {
    errors.aiUsed = 'Indicate whether AI tools were used.'
  }

  let aiDisclosure: string | undefined
  if (raw.aiUsed === true) {
    const disc = normalizeSpace(raw.aiDisclosure)
    if (!disc || disc.length < 5 || disc.length > 600 || hasControlChars(disc)) {
      errors.aiDisclosure = 'Briefly disclose how AI tools were used (5–600 characters).'
    } else {
      aiDisclosure = disc
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    data: {
      week: weekNum as 0 | 1 | 2 | 3 | 4,
      projectTitle,
      summary,
      repoUrl: parsedRepo!.canonicalUrl,
      liveDemoUrl,
      videoUrl: videoUrl!,
      partnerGithubUsername,
      bomCostInr: Math.round(bomCostInr * 100) / 100,
      featureConsent: Boolean(raw.featureConsent),
      publicListingConsent: Boolean(raw.publicListingConsent),
      checklistConfirmed: DOCUMENTATION_CHECKLIST.map(c => c.id),
      aiUsed: Boolean(raw.aiUsed),
      aiDisclosure,
    },
  }
}

/**
 * Neutralise formula-leading characters (=, +, -, @, tab, CR) in exported CSV cells.
 */
export function neutralizeCsvCell(value: string | number | null | undefined): string {
  const s = value == null ? '' : String(value)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}
