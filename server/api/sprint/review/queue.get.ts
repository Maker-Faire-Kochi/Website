import { SPRINT_REVIEW_SLA_HOURS } from '../../../../shared/sprint/constants'
import {
  isReviewerUsername,
  isSprintDbConfigured,
  requireSprintSession,
} from '../../../utils/sprintSecurity'
import { useSupabaseService } from '../../../utils/supabase'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const session = await requireSprintSession(event)
  const allowed = await isReviewerUsername(session.githubUsername)
  if (!allowed) {
    throw createError({ statusCode: 403, statusMessage: 'Reviewer access required.' })
  }

  if (!isSprintDbConfigured()) {
    return { configured: false, queue: [], auditLog: [] }
  }

  const sb = useSupabaseService()

  const { data: entries } = await sb
    .from('sprint_entries')
    .select(`
      id, week, project_title, summary, status, repo_url, live_demo_url, video_url,
      bom_cost_inr, submitted_at, updated_at, repo_checks, checklist_confirmed,
      ai_used, ai_disclosure, reviewer_note,
      lead:sprint_participants!sprint_entries_lead_participant_id_fkey(name, city, district, github_username)
    `)
    .order('submitted_at', { ascending: true })
    .limit(100)

  const entryIds = (entries ?? []).map(e => e.id)
  const { data: members } = entryIds.length
    ? await sb
        .from('sprint_entry_members')
        .select('entry_id, github_username, role')
        .in('entry_id', entryIds)
    : { data: [] }

  const { data: auditLog } = await sb
    .from('sprint_review_log')
    .select('id, entry_id, reviewer_github_username, action, note, created_at')
    .order('created_at', { ascending: false })
    .limit(50)

  const queue = (entries ?? []).map((e) => {
    const lead = Array.isArray(e.lead) ? e.lead[0] : e.lead
    const submittedMs = new Date(e.updated_at || e.submitted_at).getTime()
    const slaDeadlineAt = new Date(submittedMs + SPRINT_REVIEW_SLA_HOURS * 3600 * 1000).toISOString()
    const entryMembers = (members ?? [])
      .filter(m => m.entry_id === e.id)
      .map(m => ({
        name: m.role === 'lead' ? (lead?.name || m.github_username) : m.github_username,
        githubUsername: m.github_username,
        role: m.role as 'lead' | 'partner',
      }))

    return {
      id: e.id,
      week: e.week,
      projectTitle: e.project_title,
      summary: e.summary,
      status: e.status,
      repoUrl: e.repo_url,
      liveDemoUrl: e.live_demo_url,
      videoUrl: e.video_url,
      bomCostInr: Number(e.bom_cost_inr),
      city: lead?.city || '',
      district: lead?.district || 'Elsewhere',
      submittedAt: e.submitted_at,
      updatedAt: e.updated_at,
      slaDeadlineAt,
      repoChecks: e.repo_checks,
      checklistConfirmed: Array.isArray(e.checklist_confirmed) ? e.checklist_confirmed : [],
      aiUsed: Boolean(e.ai_used),
      aiDisclosure: e.ai_disclosure,
      reviewerNote: e.reviewer_note,
      members: entryMembers,
    }
  })

  return {
    configured: true,
    queue,
    auditLog: auditLog ?? [],
  }
})
