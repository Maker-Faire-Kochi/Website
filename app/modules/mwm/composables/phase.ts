import {
  currentPhase,
  FINAL_DEADLINE,
  FINAL_LABEL,
  istDay,
  REGISTRATION_OPENS,
  WEEKS,
} from '~~/shared/mwm/schedule'

/** "2026-12-01", the IST calendar date, for <time datetime>. */
export function istIso(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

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
      if (p.next) {
        const lead = w.id === 0 ? `Week 0 · ${w.title} warm-up is open` : `Week ${w.id} · ${w.title} is open`
        return { text: `${lead} — Week ${p.next.id} drops ${p.next.opensLabel}`, target: p.next.opens, targetLabel: `until Week ${p.next.id} drops` }
      }
      return { text: `All four challenges are open · final deadline ${FINAL_LABEL}`, target: FINAL_DEADLINE, targetLabel: 'until the final deadline' }
    }
    case 'judging':
      return { text: 'Submissions closed · winners’ announcement date to be confirmed', target: null, targetLabel: '' }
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
