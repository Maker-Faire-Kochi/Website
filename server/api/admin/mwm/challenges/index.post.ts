import { validateChallenge, type ChallengeInput } from '../../../../../shared/mwm/challenge'

/**
 * Save one week. The WHERE repeats what validation checked, because another organizer may have saved in between: the
 * revision they saw, the order of the drop dates, the deadline, and that an opened week keeps its date.
 */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  assertSameOrigin(event)
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const body = await readJsonBodyLimited<Partial<ChallengeInput>>(event, 64 * 1024)
  const db = useD1(event)
  const now = new Date()
  const result = validateChallenge(body, await readMwmSprint(db), now)
  if (!result.ok) throw createError({ statusCode: 400, statusMessage: result.errors.join('. '), data: { errors: result.errors } })

  const { data } = result
  const opens = data.opens?.toISOString() ?? null
  const { meta } = await db.prepare(
    `UPDATE mwm_challenges SET title = ?, short = ?, opens_at = ?, summary = ?, must_have = ?, stretch = ?,
       starting_points = ?, why_here = ?, build_date = ?, build_event = ?, build_what = ?,
       revision = revision + 1, updated_at = ?, updated_by = ?
     WHERE week = ? AND revision = ? AND (opens_at IS ? OR opens_at IS NULL OR opens_at > ?)
       AND NOT EXISTS (SELECT 1 FROM mwm_challenges o WHERE (o.week < ? AND o.opens_at >= ?) OR (o.week > ? AND o.opens_at <= ?))
       AND NOT EXISTS (SELECT 1 FROM mwm_sprint WHERE final_deadline <= ?)`,
  ).bind(data.title, data.short, opens, data.summary, JSON.stringify(data.mustHave), JSON.stringify(data.stretch),
    data.startingPoints, data.whyHere, data.buildDate || null, data.buildEvent, data.buildWhat, now.toISOString(), organizer.email,
    data.week, data.revision, opens, now.toISOString(), data.week, opens, data.week, opens, opens).run()
  if (!meta.changes) throw createError({ statusCode: 409, statusMessage: 'The schedule changed. Refresh and try again.' })
  forgetMwmSprint()
  return { ok: true }
})
