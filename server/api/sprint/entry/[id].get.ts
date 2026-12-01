import type { SprintEntryPublic } from '../../../../shared/sprint/types'
import { isSprintDbConfigured } from '../../../utils/sprintSecurity'
import { useSupabaseService } from '../../../utils/supabase'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default defineEventHandler(async (event): Promise<{ entry: SprintEntryPublic }> => {
  const id = getRouterParam(event, 'id') || ''
  if (!UUID_RE.test(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Entry not found' })
  }

  if (!isSprintDbConfigured()) {
    throw createError({ statusCode: 404, statusMessage: 'Entry not found' })
  }

  const sb = useSupabaseService()
  const { data } = await sb
    .from('sprint_entries')
    .select(`
      id, week, project_title, summary, repo_url, live_demo_url, video_url,
      bom_cost_inr, status, public_listing_consent, accepted_at,
      lead:sprint_participants!sprint_entries_lead_participant_id_fkey(
        name, handle, city, district, team_name, github_username, public_listing_consent, disqualified
      )
    `)
    .eq('id', id)
    .eq('status', 'accepted')
    .eq('public_listing_consent', true)
    .maybeSingle()

  if (!data) {
    throw createError({ statusCode: 404, statusMessage: 'Entry not found' })
  }

  const lead = Array.isArray(data.lead) ? data.lead[0] : data.lead
  if (!lead || !lead.public_listing_consent || lead.disqualified) {
    throw createError({ statusCode: 404, statusMessage: 'Entry not found' })
  }

  const { data: members } = await sb
    .from('sprint_entry_members')
    .select('github_username, role, participant:sprint_participants(name, handle, public_listing_consent)')
    .eq('entry_id', data.id)

  const publicMembers = (members ?? []).map((m) => {
    const p = Array.isArray(m.participant) ? m.participant[0] : m.participant
    return {
      name: p?.public_listing_consent ? p.name : m.github_username,
      handle: p?.public_listing_consent ? p.handle : '',
      githubUsername: m.github_username,
    }
  })

  setResponseHeader(event, 'Cache-Control', 'public, max-age=60, s-maxage=300')

  return {
    entry: {
      id: data.id,
      week: data.week as 0 | 1 | 2 | 3 | 4,
      projectTitle: data.project_title,
      summary: data.summary,
      city: lead.city,
      district: lead.district,
      teamName: lead.team_name,
      members: publicMembers,
      repoUrl: data.repo_url,
      liveDemoUrl: data.live_demo_url,
      videoUrl: data.video_url,
      bomCostInr: Number(data.bom_cost_inr),
      acceptedAt: data.accepted_at,
    },
  }
})
