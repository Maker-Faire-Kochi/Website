import { neutralizeCsvCell } from '../../../../shared/sprint/validate'
import {
  isReviewerUsername,
  isSprintDbConfigured,
  requireSprintSession,
} from '../../../utils/sprintSecurity'
import { useSupabaseService } from '../../../utils/supabase'

export default defineEventHandler(async (event) => {
  const session = await requireSprintSession(event)
  const allowed = await isReviewerUsername(session.githubUsername)
  if (!allowed) {
    throw createError({ statusCode: 403, statusMessage: 'Reviewer access required.' })
  }

  const type = String(getQuery(event).type || 'registrations')
  if (type !== 'registrations' && type !== 'teams' && type !== 'submissions') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid export type.' })
  }

  setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'Content-Disposition', `attachment; filename="makewithmakey-${type}.csv"`)
  setResponseHeader(event, 'Cache-Control', 'no-store')

  if (!isSprintDbConfigured()) return ''

  const sb = useSupabaseService()
  const lines: string[] = []

  if (type === 'registrations') {
    const { data } = await sb.from('sprint_participants').select('name, full_name, email, github_username, team_type, team_name, district, build_athon_pref, participation_status, created_at')
    lines.push(['Name', 'Email', 'GitHub', 'Team Type', 'Team Name', 'District', 'Build-a-thon', 'Status', 'Registered At'].map(neutralizeCsvCell).join(','))
    for (const r of data ?? []) {
      lines.push([r.full_name || r.name, r.email, r.github_username, r.team_type, r.team_name, r.district, r.build_athon_pref, r.participation_status, r.created_at].map(neutralizeCsvCell).join(','))
    }
  } else if (type === 'teams') {
    const { data } = await sb.from('sprint_teams').select('id, team_name, team_type, created_at')
    lines.push(['Team ID', 'Team Name', 'Team Type', 'Created At'].map(neutralizeCsvCell).join(','))
    for (const t of data ?? []) {
      lines.push([t.id, t.team_name, t.team_type, t.created_at].map(neutralizeCsvCell).join(','))
    }
  } else {
    const { data } = await sb.from('sprint_entries').select('id, week, project_title, repo_url, status, reviewed_by, submitted_at, updated_at')
    lines.push(['Entry ID', 'Week', 'Project Title', 'Repository URL', 'Status', 'Reviewer', 'Submitted At', 'Updated At'].map(neutralizeCsvCell).join(','))
    for (const e of data ?? []) {
      lines.push([e.id, e.week, e.project_title, e.repo_url, e.status, e.reviewed_by, e.submitted_at, e.updated_at].map(neutralizeCsvCell).join(','))
    }
  }

  return lines.join('\n')
})
