import type { H3Event } from 'h3'
import { DEFAULT_SPRINT, publicSprint, toSprint, type Sprint, type Week, type WeekId } from '../../shared/mwm/schedule'
import type { MwmBrief } from '../../shared/mwm/types'
import { useD1, type D1Database } from './d1'

/**
 * The sprint schedule lives in D1 (`mwm_challenges`, `mwm_sprint`; edited at /admin/challenges).
 * `readMwmSprint` holds unopened weeks in full: use it for gates only and never return it from a public route.
 */
interface WeekRow {
  week: WeekId, title: string, short: string, opens_at: string | null
  build_date: string | null, build_event: string, build_what: string
}
interface BriefRow {
  week: WeekId, summary: string | null, must_have: string | null, stretch: string | null
  starting_points: string | null, why_here: string | null
}

/** Straight from D1, every time: submissions, uploads, invites and registration are decided on this. */
export async function readMwmSprint(db: D1Database): Promise<Sprint> {
  const { results } = await db.prepare(
    `SELECT week, title, short, opens_at, build_date, build_event, build_what,
       (SELECT final_deadline FROM mwm_sprint WHERE id = 1) AS final_deadline FROM mwm_challenges ORDER BY week`,
  ).all<WeekRow & { final_deadline: string | null }>()
  const deadline = results[0]?.final_deadline
  if (results.length !== DEFAULT_SPRINT.weeks.length || !deadline) {
    throw createError({ statusCode: 503, statusMessage: 'The challenge schedule is unavailable. Try again soon.' })
  }
  return toSprint({
    deadline,
    weeks: results.map(({ week, title, short, opens_at, build_date, build_event, build_what }) => ({
      id: week, title, short, opens: opens_at,
      build: build_date ? { date: build_date, event: build_event, what: build_what } : null,
    })),
  })
}

/** Opened briefs only: SQLite itself withholds the rest, so sealed text never reaches the Worker for a public request. */
export async function readMwmBriefs(db: D1Database, now: Date): Promise<Map<WeekId, MwmBrief>> {
  const { results } = await db.prepare(
    `SELECT week, summary, must_have, stretch, starting_points, why_here FROM mwm_challenges
     WHERE opens_at <= ? AND summary != ''`,
  ).bind(now.toISOString()).all<BriefRow>()
  return new Map(results.map(row => [row.week, {
    summary: row.summary!, mustHave: JSON.parse(row.must_have!), stretch: JSON.parse(row.stretch!),
    startingPoints: row.starting_points!, whyHere: row.why_here!,
  }]))
}

const FRESH_MS = 30_000
let last: { at: number, sprint: Sprint } | null = null

/**
 * For showing (pages, mail, llms.txt): already masked, so it is safe to return. Only the MASKED copy is cached, so an old
 * copy can show a week up to FRESH_MS late but never early, even if its reveal was just moved. If D1 is down it shows the
 * last copy, or what was announced, instead of failing. It never decides what is open.
 */
export async function publicMwmSprint(event: H3Event): Promise<Sprint> {
  if (!last || Date.now() - last.at >= FRESH_MS) {
    try {
      last = { at: Date.now(), sprint: await freshPublicSprint(useD1(event)) }
    } catch (error) {
      console.error('[mwm] showing the last known schedule:', error instanceof Error ? error.message : error)
    }
  }
  return last?.sprint ?? toSprint(publicSprint(DEFAULT_SPRINT, new Date()))
}
export async function freshPublicSprint(db: D1Database): Promise<Sprint> {
  const sprint = await readMwmSprint(db)
  return toSprint(publicSprint(sprint, new Date()))
}

/** This isolate shows an edit at once; the others follow within FRESH_MS. */
export function forgetMwmSprint() {
  last = null
}

export const findMwmWeek = (sprint: Sprint, now: Date, param: string | undefined): Week | undefined =>
  // A name only finds its week once it is public, or guessing names would confirm one.
  sprint.weeks.find(week => String(week.id) === param || (week.opens !== null && now >= week.opens && week.slug === param))
