import { KERALA_DISTRICTS } from '../../../shared/sprint/constants'
import { isSprintDbConfigured } from '../../utils/sprintSecurity'
import { useSupabaseService } from '../../utils/supabase'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60, s-maxage=120')

  if (!isSprintDbConfigured()) {
    return { totalAccepted: 0, districts: [], entries: [] }
  }

  try {
    const sb = useSupabaseService()
    const { data } = await sb
      .from('sprint_entries')
      .select(`
        id, week, project_title, summary, accepted_at,
        lead:sprint_participants!sprint_entries_lead_participant_id_fkey(
          name, handle, city, district, team_name, public_listing_consent, disqualified
        )
      `)
      .eq('status', 'accepted')
      .eq('public_listing_consent', true)
      .order('accepted_at', { ascending: false })
      .limit(500)

    const entries = (data ?? [])
      .map((row) => {
        const lead = Array.isArray(row.lead) ? row.lead[0] : row.lead
        if (!lead || !lead.public_listing_consent || lead.disqualified) return null
        return {
          id: row.id,
          week: row.week as 0 | 1 | 2 | 3 | 4,
          projectTitle: row.project_title,
          summary: row.summary,
          city: lead.city,
          district: KERALA_DISTRICTS.includes(lead.district) ? lead.district : 'Elsewhere',
          teamName: lead.team_name,
          leadName: lead.name,
          leadHandle: lead.handle,
          acceptedAt: row.accepted_at,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    const counts = new Map<string, number>()
    for (const e of entries) {
      counts.set(e.district, (counts.get(e.district) ?? 0) + 1)
    }

    const districts = Array.from(counts.entries()).map(([district, count]) => ({ district, count }))

    return {
      totalAccepted: entries.length,
      districts,
      entries,
    }
  } catch {
    return { totalAccepted: 0, districts: [], entries: [] }
  }
})
