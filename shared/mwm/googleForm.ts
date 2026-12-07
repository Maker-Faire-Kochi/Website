import type { RegistrationRow, SubmissionRow } from './types'
import { BUILDATHON } from './types'

/**
 * Make with Makey — Google Form mirrors (Supabase is the record; these are a
 * parallel copy). The form ACTION urls are server-only runtime config
 * (NUXT_MWM_REGISTER_GFORM_ACTION / NUXT_MWM_SUBMIT_GFORM_ACTION).
 *
 * PLACEHOLDER entry ids: replace each `entry.0000…` with the real id from the
 * form's prefilled link once the forms exist. Choice labels must match the
 * form's options byte-for-byte or Google drops the answer.
 */
export const REGISTER_ENTRY = {
  email: 'emailAddress',
  name: 'entry.0000000001',
  city: 'entry.0000000002',
  team: 'entry.0000000003',
  buildathon: 'entry.0000000004',
  under18: 'entry.0000000005',
} as const

export const SUBMIT_ENTRY = {
  email: 'emailAddress',
  week: 'entry.0000000011',
  projectName: 'entry.0000000012',
  team: 'entry.0000000013',
  city: 'entry.0000000014',
  projectUrl: 'entry.0000000015',
  demoUrl: 'entry.0000000016',
  bomCostInr: 'entry.0000000017',
  proofVideoKey: 'entry.0000000018',
  consentFeature: 'entry.0000000019',
  notes: 'entry.0000000020',
} as const

/** True until the placeholder ids above are replaced. */
export const GFORM_PLACEHOLDER = REGISTER_ENTRY.name.startsWith('entry.000000')

const yesNo = (b: boolean) => (b ? 'Yes' : 'No')

export function registrationGoogleBody(row: RegistrationRow): URLSearchParams {
  const b = new URLSearchParams()
  b.set(REGISTER_ENTRY.email, row.email)
  b.set(REGISTER_ENTRY.name, row.name)
  b.set(REGISTER_ENTRY.city, row.city)
  if (row.team) b.set(REGISTER_ENTRY.team, row.team)
  b.set(REGISTER_ENTRY.buildathon, BUILDATHON.find((o) => o.value === row.buildathon)!.label)
  b.set(REGISTER_ENTRY.under18, yesNo(row.under18))
  return b
}

export function submissionGoogleBody(row: SubmissionRow): URLSearchParams {
  const b = new URLSearchParams()
  b.set(SUBMIT_ENTRY.email, row.email)
  b.set(SUBMIT_ENTRY.week, `Week ${row.week}`)
  b.set(SUBMIT_ENTRY.projectName, row.project_name)
  b.set(SUBMIT_ENTRY.team, row.team)
  b.set(SUBMIT_ENTRY.city, row.city)
  b.set(SUBMIT_ENTRY.projectUrl, row.project_url)
  b.set(SUBMIT_ENTRY.demoUrl, row.demo_url)
  b.set(SUBMIT_ENTRY.bomCostInr, String(row.bom_cost_inr))
  if (row.proof_video_key) b.set(SUBMIT_ENTRY.proofVideoKey, row.proof_video_key)
  b.set(SUBMIT_ENTRY.consentFeature, yesNo(row.consent_feature))
  if (row.notes) b.set(SUBMIT_ENTRY.notes, row.notes)
  return b
}
