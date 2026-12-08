import { MWM_BRIEFS } from './mwmBriefs'
import type { H3Event } from 'h3'
import type { Week } from '../../shared/mwm/schedule'

export function setMwmReleaseCache(event: H3Event, now: Date, next?: Date) {
  const untilNext = next ? +next - +now : null
  const maxAge = untilNext === null ? 60 : Math.min(60, Math.floor(untilNext / 1000))
  setResponseHeader(event, 'Cache-Control', `public, max-age=${maxAge}`)
  if (untilNext !== null) setResponseHeader(event, 'X-Mwm-Refresh-In', String(untilNext))
}

export function mwmChallenge(week: Week, now: Date) {
  const preview = { id: week.id, label: week.title, dropsAt: week.opens.toISOString() }
  return now < week.opens ? preview : { ...week, ...MWM_BRIEFS[week.id], ...preview }
}
