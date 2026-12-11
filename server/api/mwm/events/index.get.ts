import { toPublicEvent, type EventRow } from '../../../../shared/mwm/events'

/** Approved events that have not ended, soonest first. Public fields only (`toPublicEvent`). */
export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const { results } = await useD1(event)
    .prepare(
      `SELECT * FROM mwm_events
       WHERE status = 'approved' AND ends_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       ORDER BY starts_at LIMIT 100`,
    )
    .all<EventRow>()
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60')
  return { events: results.map(toPublicEvent) }
})
