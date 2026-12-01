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
    return {
      configured: false,
      overview: {
        totalParticipants: 0,
        totalTeams: 0,
        soloTeams: 0,
        duoTeams: 0,
        totalSubmissions: 0,
        pendingReview: 0,
        accepted: 0,
        requiresAction: 0,
        rejected: 0,
      },
      registrations: [],
      teams: [],
      submissions: [],
      auditLog: [],
    }
  }

  const sb = useSupabaseService()

  const [{ data: participants }, { data: teams }, { data: members }, { data: entries }, { data: auditLog }] = await Promise.all([
    sb.from('sprint_participants').select('id, name, full_name, email, github_username, github_verified_at, team_type, team_name, district, build_athon_pref, participation_status, created_at').order('created_at', { ascending: false }),
    sb.from('sprint_teams').select('id, team_name, team_type, team_leader_id, created_at').order('created_at', { ascending: false }),
    sb.from('sprint_team_members').select('team_id, participant_id, role'),
    sb.from('sprint_entries').select('id, week, team_id, lead_participant_id, project_title, repo_url, status, repo_checks, reviewed_by, reviewed_at, submitted_at, updated_at').order('submitted_at', { ascending: false }),
    sb.from('sprint_review_log').select('id, entry_id, reviewer_github_username, action, previous_status, new_status, note, created_at').order('created_at', { ascending: false }).limit(50),
  ])

  const pList = participants ?? []
  const tList = teams ?? []
  const mList = members ?? []
  const eList = entries ?? []

  const pById = new Map(pList.map(p => [p.id, p]))
  const tById = new Map(tList.map(t => [t.id, t]))

  const registrations = pList.map((p) => {
    const mem = mList.find(m => m.participant_id === p.id)
    const team = mem ? tById.get(mem.team_id) : null
    return {
      id: p.id,
      name: p.full_name || p.name,
      email: p.email,
      githubUsername: p.github_username,
      githubLinked: Boolean(p.github_verified_at || p.github_username),
      teamName: team?.team_name || p.team_name || '—',
      teamType: team?.team_type || p.team_type,
      district: p.district,
      buildAthonPref: p.build_athon_pref,
      createdAt: p.created_at,
      participationStatus: p.participation_status || 'active',
    }
  })

  const teamsOut = tList.map((t) => {
    const tMembers = mList
      .filter(m => m.team_id === t.id)
      .map((m) => {
        const p = pById.get(m.participant_id)
        return {
          name: p ? (p.full_name || p.name) : 'Member',
          githubUsername: p?.github_username || null,
          role: m.role,
        }
      })
    const leader = pById.get(t.team_leader_id)
    const teamEntries = eList.filter(e => e.team_id === t.id)
    const weekStatus = (w: number) => teamEntries.find(e => e.week === w)?.status ?? 'not_submitted'

    return {
      id: t.id,
      teamName: t.team_name,
      teamType: t.team_type,
      leaderName: leader ? (leader.full_name || leader.name) : '—',
      members: tMembers,
      createdAt: t.created_at,
      weeks: {
        1: weekStatus(1),
        2: weekStatus(2),
        3: weekStatus(3),
        4: weekStatus(4),
      },
    }
  })

  const submissions = eList.map((e) => {
    const team = e.team_id ? tById.get(e.team_id) : null
    const lead = pById.get(e.lead_participant_id)
    return {
      id: e.id,
      week: e.week,
      projectTitle: e.project_title,
      teamName: team?.team_name || lead?.team_name || lead?.name || '—',
      repoUrl: e.repo_url,
      repoOk: Boolean((e.repo_checks as { ok?: boolean } | null)?.ok),
      status: e.status,
      reviewer: e.reviewed_by || '—',
      submittedAt: e.submitted_at,
      updatedAt: e.updated_at,
    }
  })

  return {
    configured: true,
    overview: {
      totalParticipants: pList.length,
      totalTeams: tList.length,
      soloTeams: tList.filter(t => t.team_type === 'solo').length,
      duoTeams: tList.filter(t => t.team_type === 'duo').length,
      totalSubmissions: eList.length,
      pendingReview: eList.filter(e => e.status === 'pending_review').length,
      accepted: eList.filter(e => e.status === 'accepted').length,
      requiresAction: eList.filter(e => e.status === 'requires_action').length,
      rejected: eList.filter(e => e.status === 'rejected').length,
    },
    registrations,
    teams: teamsOut,
    submissions,
    auditLog: auditLog ?? [],
  }
})
