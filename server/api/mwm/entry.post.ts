import { isOnTime } from '../../../shared/mwm/schedule'
import type { EntryCreateInput } from '../../../shared/mwm/types'

export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event)
  const body = await readJsonBodyLimited<Partial<EntryCreateInput>>(event, 64 * 1024)
  if (typeof body?.website === 'string' && body.website.trim()) return { ok: true, onTime: false }

  const sprint = await readMwmSprint(db)
  const data = validateMwmEntry(body, mwmSubmissionTime(sprint.deadline), sprint)
  const { week, proof_video_key: proof } = data
  const draftId = body?.draftId
  if (proof && !validMwmId(draftId)) {
    throw createError({ statusCode: 400, statusMessage: 'A draft ID is required for the proof video' })
  }
  const target = proof && draftId ? { draftId } : null
  if (proof && target) await checkMwmProof(db, proof, participant.id, week, target)
  const invitees = await resolveMwmInvites(db, participant, data.invite_handles)
  const eligibleIds = [participant.id, ...invitees]
  const intentGuard = target ? `AND EXISTS (SELECT 1 FROM mwm_upload_intents WHERE ${mwmProofWhere(target)})` : ''
  const id = crypto.randomUUID()
  const now = mwmSubmissionTime(sprint.deadline)
  const submittedAt = now.toISOString()
  const intentArgs = proof && target ? mwmProofArgs(proof, participant.id, week, target, submittedAt) : []
  const onTime = isOnTime(sprint.weeks.find((item) => item.id === week)!, now, sprint.deadline)
  const entry = db.prepare(
    `INSERT INTO mwm_entries (
       id, lead_id, week, team_name, project_title, summary, repo_url, demo_url, video_url,
       proof_video_key, bom_cost_inr, ai_used, ai_disclosure, feature_consent, public_listing_consent,
       checklist, build_type, on_time, submitted_at, updated_at
     )
     SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
     WHERE ${mwmActiveGuard(eligibleIds)} ${intentGuard}`,
  ).bind(id, participant.id, week, ...mwmEntryBindings(data), Number(onTime), submittedAt, submittedAt,
    ...eligibleIds, ...intentArgs)
  const member = (participantId: string, role: 'lead' | 'member', state: 'confirmed' | 'invited') =>
    db.prepare('INSERT INTO mwm_entry_members (entry_id, week, participant_id, role, state) VALUES (?, ?, ?, ?, ?)')
      .bind(id, week, participantId, role, state)

  try {
    // The lead's FK aborts the batch if the guarded entry INSERT matched nothing.
    const [result] = await db.batch([
      entry, member(participant.id, 'lead', 'confirmed'), ...invitees.map((id) => member(id, 'member', 'invited')),
    ])
    if (!result?.meta.changes) throw mwmConflict()
  } catch (error) {
    if (mwmSqlError(error).includes('FOREIGN KEY constraint failed')) throw mwmConflict()
    rethrowMwmEntryWrite(error)
  }
  return { ok: true, id, revision: 0, onTime }
})
