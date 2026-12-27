import type { H3Event } from 'h3'
import { isRevealed, SEALED, type Week } from '../../shared/mwm/schedule'
import type { MwmBrief, MwmChallenge } from '../../shared/mwm/types'

const SEALED_REFRESH_MS = 60_000

/**
 * When an open page should look again. While a week is sealed that is a flat minute, always: a wait worked out from the
 * reveal time would tell anyone when it is. Otherwise it is the next boundary the public already knows.
 */
export function setMwmReleaseCache(event: H3Event, now: Date, sealed: boolean, known?: Date) {
  const wait = known ? +known - +now : null
  const refresh = sealed ? Math.min(SEALED_REFRESH_MS, wait ?? SEALED_REFRESH_MS) : wait
  setResponseHeader(event, 'Cache-Control', `public, max-age=${Math.min(sealed ? 30 : 60, Math.floor((wait ?? 60_000) / 1000))}`)
  if (refresh !== null) setResponseHeader(event, 'X-Mwm-Refresh-In', String(refresh))
}

/** The database already withheld a sealed brief (`readMwmBriefs`); the date is checked again before anything ships. */
export function mwmChallenge(week: Week, now: Date, brief?: MwmBrief): MwmChallenge {
  if (!isRevealed(week, now)) return { id: week.id, label: SEALED, dropsAt: null }
  const preview = { id: week.id, label: week.title, short: week.short, dropsAt: week.opens!.toISOString() }
  return brief ? { ...brief, ...preview } : preview
}
