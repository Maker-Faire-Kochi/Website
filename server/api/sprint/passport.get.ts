import type { SprintPassportPublic, SprintStampPublic } from '../../../shared/sprint/types'
import { isSprintDbConfigured, requireSprintSession } from '../../utils/sprintSecurity'
import { useSupabaseService } from '../../utils/supabase'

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

export default defineEventHandler(async (event): Promise<{ passport: SprintPassportPublic | null }> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const session = await requireSprintSession(event)
  if (!isSprintDbConfigured()) return { passport: null }

  const sb = useSupabaseService()
  const { data: p } = await sb
    .from('sprint_participants')
    .select('id, passport_number, handle, name, full_name, city, district, github_username')
    .eq('auth_user_id', session.authUserId)
    .maybeSingle()

  if (!p) return { passport: null }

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

  return {
    passport: {
      passportNumber: p.passport_number,
      handle: p.handle,
      name: p.full_name || p.name,
      city: p.city,
      district: p.district,
      githubUsername: p.github_username,
      stamps,
      acceptedCount,
      milestoneLevel,
    },
  }
})
