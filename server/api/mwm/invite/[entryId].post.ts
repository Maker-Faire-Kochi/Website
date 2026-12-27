import { weekIsOpen, type WeekId } from '../../../../shared/mwm/schedule'

export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event, false)
  const body = await readJsonBodyLimited<{ action?: unknown }>(event, 1024)
  const id = getRouterParam(event, 'entryId')
  const action = body?.action
  if (!validMwmId(id) || (action !== 'accept' && action !== 'decline')) {
    throw createError({ statusCode: 400, statusMessage: 'Choose accept or decline' })
  }
  if (action === 'accept') await assertMwmActive(db, participant.id)

  const entry = await db.prepare(
    `SELECT e.revision, e.status, e.week FROM mwm_entries e JOIN mwm_entry_members m ON m.entry_id = e.id
     WHERE e.id = ? AND m.participant_id = ? AND m.state = 'invited'`,
  ).bind(id, participant.id).first<{ revision: number, status: string, week: WeekId }>()
  if (!entry) throw mwmNotFound()
  if (entry.status === 'accepted') throw mwmConflict('The accepted entry roster is locked')
  if (action === 'accept') {
    const { weeks, deadline } = await readMwmSprint(db)
    const week = weeks.find(item => item.id === entry.week)
    if (!week || !weekIsOpen(week, mwmSubmissionTime(deadline), deadline)) {
      throw createError({ statusCode: 400, statusMessage: 'This challenge week has not opened' })
    }
  }

  const state = action === 'accept' ? 'confirmed' : 'declined'
  const eligibility = action === 'accept' ? `AND ${mwmActiveGuard([participant.id])}` : ''
  try {
    const [member, bump] = await db.batch([
      db.prepare(
        `UPDATE mwm_entry_members SET state = ?
         WHERE entry_id = ? AND participant_id = ? AND state = 'invited' ${eligibility}
           AND EXISTS (SELECT 1 FROM mwm_entries WHERE id = ? AND revision = ? AND status != 'accepted')`,
      ).bind(state, id, participant.id, ...(action === 'accept' ? [participant.id] : []), id, entry.revision),
      db.prepare(
        `UPDATE mwm_entries SET revision = revision + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ? AND revision = ? AND changes() = 1`,
      ).bind(id, entry.revision),
    ])
    if (!member?.meta.changes || !bump?.meta.changes) throw mwmConflict()
  } catch (error) {
    rethrowMwmEntryWrite(error)
  }
  return { ok: true, state, revision: entry.revision + 1 }
})
