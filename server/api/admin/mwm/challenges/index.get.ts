import type { AdminChallenge, AdminSchedule } from '../../../../../shared/mwm/challenge'
import { deadlineDate, istLocal, type WeekId } from '../../../../../shared/mwm/schedule'

/** Organizers only: the whole schedule WITH its sealed weeks. */
export default defineEventHandler(async (event): Promise<AdminSchedule> => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const db = useD1(event)
  const { results } = await db.prepare('SELECT * FROM mwm_challenges ORDER BY week').all<{
    week: WeekId, revision: number, title: string, short: string, opens_at: string | null, summary: string, must_have: string
    stretch: string, starting_points: string, why_here: string, build_date: string | null, build_event: string
    build_what: string, updated_at: string | null, updated_by: string | null
  }>()
  const sprint = await db.prepare('SELECT final_deadline, revision, updated_at, updated_by FROM mwm_sprint WHERE id = 1')
    .first<{ final_deadline: string, revision: number, updated_at: string | null, updated_by: string | null }>()
  if (!sprint) throw createError({ statusCode: 503, statusMessage: 'The challenge schedule is unavailable. Try again soon.' })
  const { final_deadline, ...edited } = sprint
  return {
    now: new Date().toISOString(),
    sprint: { ...edited, deadline: deadlineDate(new Date(final_deadline)) },
    challenges: results.map((row): AdminChallenge => ({
      week: row.week, revision: row.revision, title: row.title, short: row.short,
      reveal: row.opens_at ? istLocal(new Date(row.opens_at)) : '', opens: row.opens_at,
      summary: row.summary, mustHave: JSON.parse(row.must_have), stretch: JSON.parse(row.stretch),
      startingPoints: row.starting_points, whyHere: row.why_here,
      buildDate: row.build_date ?? '', buildEvent: row.build_event, buildWhat: row.build_what,
      updated_at: row.updated_at, updated_by: row.updated_by,
    })),
  }
})
