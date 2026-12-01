import type { SprintPassportPublic, SprintStampPublic } from '../../../../shared/sprint/types'
import { isSprintDbConfigured } from '../../../utils/sprintSecurity'
import { useSupabaseService } from '../../../utils/supabase'

const HANDLE_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/

function computeMilestone(stamps: SprintStampPublic[]): {
  acceptedCount: number
  milestoneLevel: SprintPassportPublic['milestoneLevel']
} {
  const challengeWeeks = stamps.filter(s => s.week >= 1 && s.week <= 4)
  const count = challengeWeeks.length
  const hasWeek0 = stamps.some(s => s.week === 0)
  if (count >= 4) return { acceptedCount: count, milestoneLevel: 'tshirt' }
  if (count >= 3) return { acceptedCount: count, milestoneLevel: 'pcb_badge' }
  if (count >= 2) return { acceptedCount: count, milestoneLevel: 'round_badge' }
  if (count >= 1 || hasWeek0) return { acceptedCount: count, milestoneLevel: 'sticker' }
  return { acceptedCount: 0, milestoneLevel: 'none' }
}

export default defineEventHandler(async (event): Promise<{ passport: SprintPassportPublic }> => {
  const handle = (getRouterParam(event, 'handle') || '').toLowerCase()
  if (!HANDLE_RE.test(handle) || !isSprintDbConfigured()) {
    throw createError({ statusCode: 404, statusMessage: 'Passport not found' })
  }

  const sb = useSupabaseService()
  const { data: p } = await sb
    .from('sprint_participants')
    .select('id, passport_number, handle, name, city, district, github_username, public_listing_consent, disqualified')
    .eq('handle', handle)
    .eq('public_listing_consent', true)
    .eq('disqualified', false)
    .maybeSingle()

  if (!p) {
    throw createError({ statusCode: 404, statusMessage: 'Passport not found' })
  }

  const { data: stampRows } = await sb
    .from('sprint_stamps')
    .select(`
      week, entry_id, stamped_at,
      entry:sprint_entries(project_title)
    `)
    .eq('participant_id', p.id)
    .order('week', { ascending: true })

  const stamps: SprintStampPublic[] = (stampRows ?? []).map((row) => {
    const entry = Array.isArray(row.entry) ? row.entry[0] : row.entry
    return {
      week: row.week as 0 | 1 | 2 | 3 | 4,
      entryId: row.entry_id,
      projectTitle: entry?.project_title || `Week ${row.week} Build`,
      city: p.city,
      district: p.district,
      stampedAt: row.stamped_at,
    }
  })

  const { acceptedCount, milestoneLevel } = computeMilestone(stamps)
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60, s-maxage=120')

  return {
    passport: {
      passportNumber: p.passport_number,
      handle: p.handle,
      name: p.name,
      city: p.city,
      district: p.district,
      githubUsername: p.github_username,
      stamps,
      acceptedCount,
      milestoneLevel,
    },
  }
})
