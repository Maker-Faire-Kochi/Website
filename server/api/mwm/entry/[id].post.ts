import type { EntryUpdateInput } from '../../../../shared/mwm/types'
import { validInviteHandles } from '../../../../shared/mwm/validate'
import type { D1Statement } from '../../../utils/d1'

const contentFields = [
  'team_name', 'project_title', 'summary', 'repo_url', 'demo_url', 'video_url', 'proof_video_key',
  'bom_cost_inr', 'ai_used', 'ai_disclosure', 'feature_consent', 'public_listing_consent', 'checklist', 'build_type',
] as const

export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event)
  const body = await readJsonBodyLimited<Partial<EntryUpdateInput>>(event, 64 * 1024)
  if (typeof body?.website === 'string' && body.website.trim()) return { ok: true }

  const id = getRouterParam(event, 'id')
  if (!validMwmId(id) || !validRevision(body?.revision)) {
    throw createError({ statusCode: 400, statusMessage: 'An entry ID and revision are required' })
  }
  const revision = body.revision
  const sprint = await readMwmSprint(db)
  const now = mwmSubmissionTime(sprint.deadline)
  const current = await getMwmLeadEntry(db, id, participant.id)
  if (!current) throw mwmNotFound()
  if (current.revision !== revision || current.status === 'accepted') throw mwmConflict()

  const resubmitting = contentFields.some((key) => Object.hasOwn(body, key))
  if (body.week !== undefined && body.week !== current.week) {
    throw createError({ statusCode: 400, statusMessage: 'An entry cannot change challenge week' })
  }

  const data = resubmitting ? validateMwmEntry({
    ...current,
    build_type: current.build_type ?? undefined,
    ai_used: current.ai_used === 1,
    feature_consent: current.feature_consent === 1,
    public_listing_consent: current.public_listing_consent === 1,
    checklist: JSON.parse(current.checklist),
    ...body,
    week: current.week,
  }, now, sprint) : null

  const inviteHandles = data?.invite_handles ?? validInviteHandles(body.invite_handles)
  if (!inviteHandles) {
    throw createError({ statusCode: 400, statusMessage: 'Invite one teammate by passport handle' })
  }
  // Leads can still withdraw multiple pending invites from an older roster.
  const revokeHandles = validInviteHandles(body.revoke_handles, 3)
  if (!revokeHandles) {
    throw createError({ statusCode: 400, statusMessage: 'Revoke up to three pending invites by passport handle' })
  }
  if (revokeHandles.some((handle) => inviteHandles.includes(handle))) {
    throw createError({ statusCode: 400, statusMessage: 'Choose either invite or revoke for each handle' })
  }
  if (!data && !inviteHandles.length && !revokeHandles.length) {
    throw createError({ statusCode: 400, statusMessage: 'No entry changes provided' })
  }

  const newProof = data && data.proof_video_key !== current.proof_video_key ? data.proof_video_key : null
  const target = { entryId: id }
  if (newProof) await checkMwmProof(db, newProof, participant.id, current.week, target)
  const invitees = await resolveMwmInvites(db, participant, inviteHandles)

  const eligibleIds = [participant.id, ...invitees]
  const updatedAt = mwmSubmissionTime(sprint.deadline).toISOString()
  const guard = `id = ? AND revision = ? AND status != 'accepted'
    AND ${mwmActiveGuard(eligibleIds)}
    ${newProof ? `AND EXISTS (SELECT 1 FROM mwm_upload_intents WHERE ${mwmProofWhere(target)})` : ''}`
  const guardArgs = [id, revision, ...eligibleIds,
    ...(newProof ? mwmProofArgs(newProof, participant.id, current.week, target, updatedAt) : [])]
  // Every roster write checks the original revision plus the same proof and eligibility
  // predicates as the entry update. Use the same expiry cutoff throughout the batch.
  const rosterGuard = `EXISTS (SELECT 1 FROM mwm_entries WHERE ${guard})`
  const statements: D1Statement[] = []
  if (revokeHandles.length) {
    statements.push(db.prepare(
      `UPDATE mwm_entry_members SET state = 'revoked'
       WHERE entry_id = ? AND state = 'invited' AND ${rosterGuard}
         AND participant_id IN (SELECT id FROM mwm_participants WHERE handle IN (${revokeHandles.map(() => '?').join(', ')}))`,
    ).bind(id, ...guardArgs, ...revokeHandles))
  }
  for (const invitee of invitees) {
    statements.push(
      db.prepare(
        `UPDATE mwm_entry_members SET state = 'invited'
         WHERE entry_id = ? AND participant_id = ? AND state IN ('declined', 'revoked') AND ${rosterGuard}`,
      ).bind(id, invitee, ...guardArgs),
      db.prepare(
        `INSERT INTO mwm_entry_members (entry_id, week, participant_id, role, state)
         SELECT ?, ?, ?, 'member', 'invited' WHERE ${rosterGuard}
           AND NOT EXISTS (SELECT 1 FROM mwm_entry_members WHERE entry_id = ? AND participant_id = ?)`,
      ).bind(id, current.week, invitee, ...guardArgs, id, invitee),
    )
  }

  statements.push(data
    ? db.prepare(
        `UPDATE mwm_entries SET team_name = ?, project_title = ?, summary = ?, repo_url = ?, demo_url = ?, video_url = ?,
           proof_video_key = ?, bom_cost_inr = ?, ai_used = ?, ai_disclosure = ?, feature_consent = ?,
           public_listing_consent = ?, checklist = ?, build_type = ?, repo_checks = NULL, status = 'pending_review', reject_reason = NULL,
           reviewer_note = NULL, reviewed_by = NULL, reviewed_at = NULL, revision = revision + 1, updated_at = ?
         WHERE ${guard}`,
      ).bind(...mwmEntryBindings(data), updatedAt, ...guardArgs)
    : db.prepare(
        `UPDATE mwm_entries SET revision = revision + 1, updated_at = ? WHERE ${guard}`,
      ).bind(updatedAt, ...guardArgs))

  try {
    const result = await db.batch(statements)
    if (!result.at(-1)?.meta.changes) throw mwmConflict()
  } catch (error) {
    rethrowMwmEntryWrite(error)
  }
  return { ok: true, id, revision: revision + 1 }
})
