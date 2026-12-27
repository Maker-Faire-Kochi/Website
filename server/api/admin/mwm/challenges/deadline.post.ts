import { validateDeadline, type DeadlineInput } from '../../../../../shared/mwm/challenge'

/** Move the final deadline. Guarded like a week: the revision they saw, and no drop on or after it. */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  assertSameOrigin(event)
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const body = await readJsonBodyLimited<Partial<DeadlineInput>>(event, 1024)
  const db = useD1(event)
  const now = new Date()
  const result = validateDeadline(body, await readMwmSprint(db), now)
  if (!result.ok) throw createError({ statusCode: 400, statusMessage: result.errors.join('. '), data: { errors: result.errors } })

  const deadline = result.data.deadline.toISOString()
  const { meta } = await db.prepare(
    `UPDATE mwm_sprint SET final_deadline = ?, revision = revision + 1, updated_at = ?, updated_by = ?
     WHERE id = 1 AND revision = ? AND NOT EXISTS (SELECT 1 FROM mwm_challenges WHERE opens_at >= ?)`,
  ).bind(deadline, now.toISOString(), organizer.email, result.data.revision, deadline).run()
  if (!meta.changes) throw createError({ statusCode: 409, statusMessage: 'The schedule changed. Refresh and try again.' })
  forgetMwmSprint()
  return { ok: true }
})
