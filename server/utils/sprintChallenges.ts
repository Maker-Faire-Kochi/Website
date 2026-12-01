import { SPRINT_WEEKS } from '../../shared/sprint/constants'
import type { ChallengeBriefPublic } from '../../shared/sprint/types'
import { useSupabaseService } from './supabase'

interface ServerChallengeContent {
  title: string
  summary: string
  problem: string
  mustHaves: string[]
  stretchGoals: string[]
  startingPoints: string[]
  whereItCanGo: string[]
}

/**
 * Server-only challenge definitions.
 * Problem statements and briefs are kept strictly server-side so they are
 * never bundled into client JavaScript or leaked before releaseIso.
 *
 * When Supabase `sprint_challenges` has a row for the week, its fields
 * override these defaults if unlocked by the database/server clock.
 */
const DEFAULT_SERVER_CHALLENGES: Record<number, ServerChallengeContent> = {
  0: {
    title: 'Hello Maker (warm-up)',
    summary: 'A one-hour task at the kick-off build-a-thon on 14th December, also open online. Build something tiny, such as a blinking LED or a single sensor reading, document it with the template and submit it.',
    problem: 'Everyone learns the submission flow before the real challenges start. Build something tiny in one hour — such as a blinking LED or a single sensor reading — document it with the 10-part template, and submit it.',
    mustHaves: [
      'A tiny working build (e.g. a blinking LED or a single sensor reading).',
      'Public GitHub repository with an approved open licence (MIT/Apache-2.0 or CERN-OHL-P/CC BY-SA 4.0).',
      'Complete 10-section README and a short working demo video.',
    ],
    stretchGoals: [
      'Join the kick-off build-a-thon on 14 December 2026 (in person or online).',
    ],
    startingPoints: [
      'How to start contributing to open source.',
      'How to document projects.',
      'How to get started with hardware and physical spaces.',
    ],
    whereItCanGo: [
      'Earns the Getting Started sticker at Maker Faire Kochi.',
    ],
  },
  1: {
    title: 'Challenge 01 — To be announced at drop',
    summary: 'Challenge 01 brief unlocks on 21 December 2026.',
    problem: 'Challenge 01 brief unlocks on 21 December 2026.',
    mustHaves: ['To be revealed at drop.'],
    stretchGoals: ['To be revealed at drop.'],
    startingPoints: ['To be revealed at drop.'],
    whereItCanGo: [],
  },
  2: {
    title: 'Challenge 02 — To be announced at drop',
    summary: 'Challenge 02 brief unlocks on 28 December 2026.',
    problem: 'Challenge 02 brief unlocks on 28 December 2026.',
    mustHaves: ['To be revealed at drop.'],
    stretchGoals: ['To be revealed at drop.'],
    startingPoints: ['To be revealed at drop.'],
    whereItCanGo: [],
  },
  3: {
    title: 'Challenge 03 — To be announced at drop',
    summary: 'Challenge 03 brief unlocks on 4 January 2027.',
    problem: 'Challenge 03 brief unlocks on 4 January 2027.',
    mustHaves: ['To be revealed at drop.'],
    stretchGoals: ['To be revealed at drop.'],
    startingPoints: ['To be revealed at drop.'],
    whereItCanGo: [],
  },
  4: {
    title: 'Challenge 04 — To be announced at drop',
    summary: 'Challenge 04 brief unlocks on 11 January 2027.',
    problem: 'Challenge 04 brief unlocks on 11 January 2027.',
    mustHaves: ['To be revealed at drop.'],
    stretchGoals: ['To be revealed at drop.'],
    startingPoints: ['To be revealed at drop.'],
    whereItCanGo: [],
  },
}

/**
 * Authoritative server-side clock check.
 * If Supabase is configured, also checks `sprint_challenges` for DB-clock-gated
 * content; otherwise uses `new Date()` against `meta.releaseIso`.
 */
export async function getChallengeBrief(week: number): Promise<ChallengeBriefPublic | null> {
  const meta = SPRINT_WEEKS.find(w => w.week === week)
  if (!meta) return null

  const releaseMs = new Date(meta.releaseIso).getTime()
  const nowMs = Date.now()
  // Week 0 (Hello Maker warm-up) is never sealed.
  let unlocked = week === 0 || nowMs >= releaseMs

  let dbRow: {
    title?: string
    summary?: string
    problem?: string
    must_haves?: string[]
    stretch_goals?: string[]
    starting_points?: string[]
    where_it_can_go?: string[]
    release_at?: string
  } | null = null

  const config = useRuntimeConfig()
  if (config.public.supabaseUrl && config.supabaseServiceRoleKey) {
    try {
      const sb = useSupabaseService()
      const { data } = await sb
        .from('sprint_challenges')
        .select('title, summary, problem, must_haves, stretch_goals, starting_points, where_it_can_go, release_at')
        .eq('week', week)
        .lte('release_at', new Date().toISOString())
        .maybeSingle()
      if (data) {
        dbRow = data
        unlocked = true
      }
    } catch {
      // Fall back to static schedule check if DB is not yet migrated
    }
  }

  if (!unlocked) {
    return {
      week: meta.week,
      label: meta.label,
      codename: meta.codename,
      releaseIso: meta.releaseIso,
      releaseDateLabel: meta.releaseDateLabel,
      unlocked: false,
    }
  }

  const fallback = DEFAULT_SERVER_CHALLENGES[week]!
  return {
    week: meta.week,
    label: meta.label,
    codename: meta.codename,
    releaseIso: meta.releaseIso,
    releaseDateLabel: meta.releaseDateLabel,
    unlocked: true,
    title: dbRow?.title || fallback.title,
    summary: dbRow?.summary || fallback.summary,
    problem: dbRow?.problem || fallback.problem,
    mustHaves: dbRow?.must_haves?.length ? dbRow.must_haves : fallback.mustHaves,
    stretchGoals: dbRow?.stretch_goals?.length ? dbRow.stretch_goals : fallback.stretchGoals,
    startingPoints: dbRow?.starting_points?.length ? dbRow.starting_points : fallback.startingPoints,
    whereItCanGo: dbRow?.where_it_can_go?.length ? dbRow.where_it_can_go : fallback.whereItCanGo,
  }
}

export async function listChallengeBriefs(): Promise<ChallengeBriefPublic[]> {
  const items = await Promise.all(SPRINT_WEEKS.map(w => getChallengeBrief(w.week)))
  return items.filter((x): x is ChallengeBriefPublic => x !== null)
}
