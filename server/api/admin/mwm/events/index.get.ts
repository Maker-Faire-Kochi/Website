import type { EventRow } from '../../../../../shared/mwm/events'

/** Organizers only: every request with its contact details, newest first. */
export default defineEventHandler(async (event) => {
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const { results } = await useD1(event)
    .prepare('SELECT * FROM mwm_events ORDER BY created_at DESC LIMIT 1000')
    .all<EventRow>()
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return { events: results }
})
