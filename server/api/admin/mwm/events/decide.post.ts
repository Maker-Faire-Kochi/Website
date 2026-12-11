import { EVENT_DECISIONS, EVENT_MAX, EVENT_STATUSES, type EventDecision, type EventRow, type EventStatus } from '../../../../../shared/mwm/events'
import { mwmEventDecisionMail, sendMail } from '../../../../utils/mailer'

/**
 * Approve, reject or cancel one request. `from` is the status the organizer saw: the UPDATE only
 * matches while the row still has it, so two organizers cannot both decide (the loser gets 409).
 */
export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const body = await readJsonBodyLimited<{ id?: unknown, from?: unknown, decision?: unknown, note?: unknown }>(event, 8 * 1024)
  const { id, from, decision, note } = body || {}

  const allowed = typeof decision === 'string' && decision in EVENT_DECISIONS
    ? (EVENT_DECISIONS[decision as EventDecision] as readonly EventStatus[])
    : null
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id) ||
    typeof from !== 'string' || !(EVENT_STATUSES as readonly string[]).includes(from) ||
    !allowed || !allowed.includes(from as EventStatus) ||
    (note != null && (typeof note !== 'string' || note.includes('\0') || [...note.trim()].length > EVENT_MAX.note))) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid decision' })
  }

  const db = useD1(event)
  const decidedNote = typeof note === 'string' && note.trim() ? note.trim() : null
  const { meta } = await db
    .prepare(
      `UPDATE mwm_events SET status = ?, decision_note = ?, decided_by = ?, decided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? AND status = ?`,
    )
    .bind(decision, decidedNote, organizer.email, id, from)
    .run()
  if (!meta.changes) {
    throw createError({ statusCode: 409, statusMessage: 'This request changed. Refresh and try again.' })
  }

  const row = await db.prepare('SELECT * FROM mwm_events WHERE id = ?').bind(id).first<EventRow>()
  if (row) await sendMail({ to: row.contact_email, ...mwmEventDecisionMail(row.contact_name, row.title, decision as EventDecision, decidedNote) })
  return { ok: true, event: row }
})
