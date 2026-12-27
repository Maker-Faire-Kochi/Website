import { isRevealed, istDate, istInstant, istLocal, istMidnight, deadlineInstant, type Sprint, type WeekId } from './schedule'
import type { MwmBrief } from './types'

/** The admin editor's rules for the schedule, shared by the form and the routes. Caps match migration 0011. */
export const CHALLENGE_MAX = { title: 80, short: 30, text: 1000, item: 400, items: 12, buildEvent: 80, buildWhat: 300 } as const

/** What an organizer sends for one week. `reveal` is the IST wall clock it opens at, "2026-12-21T18:30" ('' = not scheduled). */
export interface ChallengeInput extends MwmBrief {
  week: WeekId
  revision: number
  title: string
  short: string
  reveal: string
  /** The week's build day: all three, or none. It goes public when the week opens. */
  buildDate: string
  buildEvent: string
  buildWhat: string
}

interface Edited { updated_at: string | null, updated_by: string | null }
/** One week as organizers see it, sealed or not. Never send this shape to a public route. */
export interface AdminChallenge extends ChallengeInput, Edited { opens: string | null }
/** `deadline` is the last full day of submissions. */
export interface DeadlineInput { deadline: string, revision: number }
export interface AdminSchedule { now: string, challenges: AdminChallenge[], sprint: DeadlineInput & Edited }

type Result<T> = { ok: true, data: T } | { ok: false, errors: string[] }
type Raw<T> = Partial<Record<keyof T, unknown>> | null

const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(+istMidnight(value)) && istDate(istMidnight(value)) === value
const isLocal = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
  && !Number.isNaN(+istInstant(value)) && istLocal(istInstant(value)) === value
const isRevision = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

export function validateChallenge(raw: Raw<ChallengeInput>, { weeks, deadline }: Sprint, now: Date): Result<ChallengeInput & { opens: Date | null }> {
  const errors: string[] = []
  const text = (value: unknown, max: number, label: string, required = true) => {
    const s = typeof value === 'string' ? value.trim() : ''
    if (!s && required) errors.push(`${label} is required`)
    else if (s.includes('\0') || [...s].length > max) errors.push(`${label} must be at most ${max} characters`)
    return s
  }
  const list = (value: unknown, min: number, label: string) => {
    const items = Array.isArray(value) ? value.map(item => typeof item === 'string' ? item.trim() : '').filter(Boolean) : []
    if (items.length < min) errors.push(`${label} needs at least one line`)
    if (items.length > CHALLENGE_MAX.items) errors.push(`${label} can have at most ${CHALLENGE_MAX.items} lines`)
    if (items.some(item => item.includes('\0') || [...item].length > CHALLENGE_MAX.item)) {
      errors.push(`Each line of ${label} must be at most ${CHALLENGE_MAX.item} characters`)
    }
    return items
  }

  const index = weeks.findIndex(({ id }) => id === raw?.week)
  const week = weeks[index]
  if (!raw || !week) return { ok: false, errors: ['Choose a challenge week'] }
  if (!isRevision(raw.revision)) return { ok: false, errors: ['Refresh and try again'] }
  const hasBuild = [raw.buildDate, raw.buildEvent, raw.buildWhat].some(value => typeof value === 'string' && value.trim())
  const data = {
    week: week.id,
    revision: raw.revision,
    title: text(raw.title, CHALLENGE_MAX.title, 'Title'),
    short: text(raw.short, CHALLENGE_MAX.short, 'Short name'),
    summary: text(raw.summary, CHALLENGE_MAX.text, 'Summary'),
    mustHave: list(raw.mustHave, 1, 'Must have'),
    stretch: list(raw.stretch, 0, 'Stretch'),
    startingPoints: text(raw.startingPoints, CHALLENGE_MAX.text, 'Starting points'),
    whyHere: text(raw.whyHere, CHALLENGE_MAX.text, 'Why it matters here'),
    buildDate: hasBuild && isDay(raw.buildDate) ? raw.buildDate : '',
    buildEvent: text(raw.buildEvent, CHALLENGE_MAX.buildEvent, 'Build day name', hasBuild),
    buildWhat: text(raw.buildWhat, CHALLENGE_MAX.buildWhat, 'Build day details', hasBuild),
  }
  if (hasBuild && !data.buildDate) errors.push('Choose the build day date')

  const reveal = raw.reveal === '' ? '' : isLocal(raw.reveal) ? raw.reveal : null
  const opens = reveal ? istInstant(reveal) : null
  if (reveal === null) errors.push('Choose a valid reveal date and time')
  else if (+(opens ?? 0) !== +(week.opens ?? 0)) {
    if (isRevealed(week, now)) errors.push('This week has already opened, so its reveal time is fixed')
    else if (opens) {
      // A slip of the date picker must never release a sealed brief on the spot.
      if (opens <= now) errors.push('The reveal time must be in the future')
      if (weeks.some((other, i) => other.opens && ((i < index && other.opens >= opens) || (i > index && other.opens <= opens)))) {
        errors.push('Weeks must open in order')
      }
      if (opens >= deadline) errors.push('The reveal time must be before the final deadline')
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, data: { ...data, reveal: reveal!, opens } }
}

export function validateDeadline(raw: Raw<DeadlineInput>, { weeks }: Sprint, now: Date): Result<{ revision: number, deadline: Date }> {
  if (!isRevision(raw?.revision)) return { ok: false, errors: ['Refresh and try again'] }
  if (!isDay(raw.deadline)) return { ok: false, errors: ['Choose a valid final deadline'] }
  const deadline = deadlineInstant(raw.deadline)
  const errors: string[] = []
  if (deadline <= now) errors.push('The final deadline must be in the future')
  if (weeks.some(({ opens }) => opens && opens >= deadline)) errors.push('The final deadline must be after every reveal time')
  return errors.length ? { ok: false, errors } : { ok: true, data: { revision: raw.revision, deadline } }
}
