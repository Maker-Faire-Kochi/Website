import { FINAL_DEADLINE } from '../../shared/mwm/schedule'
import type { EntryChecklist, EntryDetails, EntryRow, UploadIntentRow } from '../../shared/mwm/types'
import { validateEntry } from '../../shared/mwm/validate'
import type { D1Database } from './d1'
import { mwmSqlError } from './mwmAccount'
import { r2Configured, r2ObjectExists } from './r2'

export function mwmConflict(message = 'The entry or upload changed. Refresh and try again.') {
  return createError({ statusCode: 409, statusMessage: message })
}

export function mwmNotFound() {
  return createError({ statusCode: 404, statusMessage: 'Not found' })
}

export function validMwmId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 200 && !value.includes('\0')
}

export function validRevision(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function mwmSubmissionTime() {
  const now = new Date()
  if (now < FINAL_DEADLINE) return now
  throw createError({ statusCode: 400, statusMessage: 'The final deadline has passed' })
}

export function getMwmLeadEntry(db: D1Database, id: string, participantId: string) {
  return db.prepare(
    `SELECT e.* FROM mwm_entries e JOIN mwm_entry_members m ON m.entry_id = e.id
     WHERE e.id = ? AND e.lead_id = ? AND m.participant_id = e.lead_id
       AND m.role = 'lead' AND m.state = 'confirmed'`,
  ).bind(id, participantId).first<EntryRow>()
}

export async function resolveMwmInvites(
  db: D1Database, lead: { handle: string }, handles: string[],
) {
  if (!handles.length) return []
  if (handles.includes(lead.handle)) {
    throw createError({ statusCode: 400, statusMessage: 'You cannot invite yourself' })
  }
  const { results } = await db.prepare(
    `SELECT p.id, p.handle, (d.participant_id IS NOT NULL) AS disqualified
     FROM mwm_participants p LEFT JOIN mwm_disqualified d ON d.participant_id = p.id
     WHERE p.handle IN (${handles.map(() => '?').join(', ')})`,
  ).bind(...handles).all<{ id: string, handle: string, disqualified: number }>()
  const unknown = handles.filter((handle) => !results.some((row) => row.handle === handle))
  const ineligible = results.filter((row) => row.disqualified).map((row) => row.handle)
  if (unknown.length || ineligible.length) {
    throw createError({
      statusCode: 400, statusMessage: 'Invalid invite handles',
      data: { unknown, ineligible },
    })
  }
  return results.map(({ id }) => id)
}

/** Recheck eligibility at the write, including after an R2 HEAD or a concurrent review. */
export function mwmActiveGuard(ids: string[]) {
  return `NOT EXISTS (SELECT 1 FROM mwm_disqualified WHERE participant_id IN (${ids.map(() => '?').join(', ')}))`
}

type ProofTarget = { entryId: string } | { draftId: string }

export function mwmProofWhere(target: ProofTarget) {
  const column = 'entryId' in target ? 'entry_id' : 'draft_id'
  return `key = ? AND participant_id = ? AND week = ? AND ${column} = ?
    AND consumed_at IS NULL AND expires_at > ?`
}

export function mwmProofArgs(key: string, participantId: string, week: number, target: ProofTarget, now: string) {
  return [key, participantId, week, 'entryId' in target ? target.entryId : target.draftId, now]
}

export async function checkMwmProof(
  db: D1Database, key: string, participantId: string, week: number, target: ProofTarget,
) {
  const intent = await db.prepare(
    `SELECT content_type, size FROM mwm_upload_intents WHERE ${mwmProofWhere(target)}`,
  ).bind(...mwmProofArgs(key, participantId, week, target, new Date().toISOString()))
    .first<Pick<UploadIntentRow, 'content_type' | 'size'>>()
  if (!intent) throw mwmConflict()
  if (!r2Configured()) throw createError({ statusCode: 503, statusMessage: 'Video storage is not configured' })
  const object = await r2ObjectExists(key, { metadata: true })
  if (!object || object.size !== intent.size || object.contentType !== intent.content_type) {
    throw createError({ statusCode: 400, statusMessage: 'Upload the proof video again' })
  }
}

export function validateMwmEntry(...args: Parameters<typeof validateEntry>) {
  const result = validateEntry(...args)
  if (!result.ok) {
    throw createError({ statusCode: 400, statusMessage: 'Validation failed', data: { errors: result.errors } })
  }
  return result.data
}

export function mwmEntryBindings(data: EntryDetails & { checklist: EntryChecklist }) {
  return [
    data.team_name, data.project_title, data.summary, data.repo_url, data.demo_url, data.video_url,
    data.proof_video_key, data.bom_cost_inr, Number(data.ai_used), data.ai_disclosure,
    Number(data.feature_consent), Number(data.public_listing_consent), JSON.stringify(data.checklist), data.build_type,
  ]
}

export function rethrowMwmEntryWrite(error: unknown) {
  const message = mwmSqlError(error)
  if (message.includes('UNIQUE constraint failed: mwm_entry_members.week, mwm_entry_members.participant_id')) {
    throw mwmConflict('You are already on a team for this week')
  }
  if (message.includes('An entry can have at most four members')) {
    throw mwmConflict('An entry can have at most four members')
  }
  throw error
}
