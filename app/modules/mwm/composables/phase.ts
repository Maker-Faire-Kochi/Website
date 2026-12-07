import {
  currentPhase,
  FINAL_DEADLINE,
  isOnTime,
  REGISTRATION_OPENS,
  TIMELINE,
  WEEKS,
  WINNERS_ANNOUNCED,
  type Week,
} from '~~/shared/mwm/schedule'

/** "Sun 3 Jan", in IST, whatever the visitor's own time zone. */
export function istDay(d: Date): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' })
    .format(d)
    .replace(',', '')
}

/** "2026-12-01", the IST calendar date, for <time datetime>. */
export function istIso(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export const FINAL_MINUTE = new Date(FINAL_DEADLINE.getTime() - 60_000)
export const FINAL_LABEL = `${istDay(FINAL_MINUTE)}, 23:59 IST`

/** The four real challenges (Week 0 is the warm-up). */
export const CHALLENGES = WEEKS.filter((w) => w.id > 0)

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']
export const challengeCountWord = NUMBER_WORDS[CHALLENGES.length] ?? String(CHALLENGES.length)

export interface PhaseLine {
  text: string
  /** What the countdown counts to, and what to call it. */
  target: Date | null
  targetLabel: string
}

export function phaseLine(now: Date): PhaseLine {
  const p = currentPhase(now)
  switch (p.kind) {
    case 'before':
      return now < REGISTRATION_OPENS
        ? { text: `Registration opens ${istDay(REGISTRATION_OPENS)}`, target: REGISTRATION_OPENS, targetLabel: 'until registration opens' }
        : { text: `Registration is open · kick-off ${p.next.opensLabel}`, target: p.next.opens, targetLabel: 'until kick-off' }
    case 'week': {
      const w = p.week
      if (isOnTime(w, now)) {
        return { text: `Week ${w.id} · ${w.title} is open — on time until ${w.onTimeLabel}`, target: w.onTimeEnds, targetLabel: 'until the on-time deadline' }
      }
      if (p.next) {
        const lead = w.id === 0 ? `Week 0 · ${w.title} warm-up is open` : `Week ${w.id} · ${w.title} is open`
        return { text: `${lead} — Week ${p.next.id} drops ${p.next.opensLabel}`, target: p.next.opens, targetLabel: `until Week ${p.next.id} drops` }
      }
      return { text: `Catch-up week: final deadline ${FINAL_LABEL}`, target: FINAL_DEADLINE, targetLabel: 'until the final deadline' }
    }
    case 'catchup':
      return { text: `Catch-up week: final deadline ${FINAL_LABEL}`, target: FINAL_DEADLINE, targetLabel: 'until the final deadline' }
    case 'judging':
      return { text: `Judging · winners announced ${istDay(WINNERS_ANNOUNCED)}`, target: WINNERS_ANNOUNCED, targetLabel: 'until the winners are announced' }
    case 'announced':
      return { text: `Winners announced ${istDay(WINNERS_ANNOUNCED)}`, target: null, targetLabel: '' }
  }
}

export interface CountdownUnit {
  key: string
  value: string
  label: string
}

export function countdownUnits(target: Date, now: Date): CountdownUnit[] {
  const ms = Math.max(0, target.getTime() - now.getTime())
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return [
    { key: 'd', value: pad(ms / 86400000), label: 'days' },
    { key: 'h', value: pad((ms % 86400000) / 3600000), label: 'hours' },
    { key: 'm', value: pad((ms % 3600000) / 60000), label: 'min' },
    { key: 's', value: pad((ms % 60000) / 1000), label: 'sec' },
  ]
}

/**
 * When each TIMELINE row starts, in the timeline's own order: registration,
 * the five weeks' drops, the catch-up (the day after Week 4's on-time window),
 * judging (the day after the final deadline), the announcement. Derived from
 * the schedule's instants; if TIMELINE ever changes shape this returns null and
 * the page simply shows no dates or highlight rather than wrong ones.
 */
const lastWeek = WEEKS[WEEKS.length - 1]!
const STARTS: Date[] = [
  REGISTRATION_OPENS,
  ...WEEKS.map((w) => w.opens),
  lastWeek.onTimeEnds ?? lastWeek.opens,
  FINAL_DEADLINE,
  WINNERS_ANNOUNCED,
]
export const TIMELINE_STARTS: Date[] | null = STARTS.length === TIMELINE.length ? STARTS : null

export type WeekState =
  | { kind: 'current' }
  | { kind: 'open' }
  | { kind: 'future'; label: string }
  | { kind: 'closed' }

export function weekState(week: Week, now: Date): WeekState {
  if (now < week.opens) return { kind: 'future', label: `Drops ${week.opensLabel}` }
  if (now >= FINAL_DEADLINE) return { kind: 'closed' }
  const p = currentPhase(now)
  if (p.kind === 'week' && p.week.id === week.id && (!week.onTimeEnds || isOnTime(week, now))) return { kind: 'current' }
  return { kind: 'open' }
}
