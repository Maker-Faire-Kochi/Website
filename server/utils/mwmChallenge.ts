import { MWM_BRIEFS } from './mwmBriefs'
import type { Week } from '../../shared/mwm/schedule'

export function mwmChallenge(week: Week, now: Date) {
  const preview = { id: week.id, label: week.title, dropsAt: week.opens.toISOString() }
  return now < week.opens ? preview : { ...week, ...MWM_BRIEFS[week.id], ...preview }
}
