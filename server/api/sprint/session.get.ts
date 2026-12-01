import {
  getSprintSession,
  isReviewerUsername,
  isSprintAuthConfigured,
  isSprintDbConfigured,
} from '../../utils/sprintSecurity'
import { useSupabaseService } from '../../utils/supabase'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const configured = {
    auth: isSprintAuthConfigured(),
    db: isSprintDbConfigured(),
  }

  const session = await getSprintSession(event)
  if (!session) {
    return { configured, user: null, participant: null, team: null, entries: [] }
  }

  const isReviewer = await isReviewerUsername(session.githubUsername)

  if (!configured.db) {
    return {
      configured,
      user: {
        authUserId: session.authUserId,
        participantId: null,
        email: session.email,
        githubLinked: session.githubLinked,
        githubId: session.githubId,
        githubUsername: session.githubUsername,
        githubProfileUrl: session.githubProfileUrl,
        providers: session.providers,
        registered: false,
        isReviewer,
      },
      participant: null,
      team: null,
      entries: [],
    }
  }

  try {
    const sb = useSupabaseService()
    const { data: p } = await sb
      .from('sprint_participants')
      .select('id, handle, passport_number, name, full_name, city, district, github_username, team_type, team_name, partner_github_username, build_athon_pref, public_listing_consent, feature_consent, participation_status, disqualified')
      .eq('auth_user_id', session.authUserId)
      .maybeSingle()

    let team: unknown = null
    let entries: unknown[] = []

    if (p?.id) {
      const { data: membership } = await sb
        .from('sprint_team_members')
        .select('team_id, role, team:sprint_teams(id, team_name, team_type, team_leader_id)')
        .eq('participant_id', p.id)
        .maybeSingle()

      if (membership?.team_id) {
        const t = Array.isArray(membership.team) ? membership.team[0] : membership.team
        const { data: members } = await sb
          .from('sprint_team_members')
          .select('participant_id, role, participant:sprint_participants(name, github_username)')
          .eq('team_id', membership.team_id)

        team = t
          ? {
              id: t.id,
              teamName: t.team_name,
              teamType: t.team_type,
              teamLeaderId: t.team_leader_id,
              members: (members ?? []).map((m) => {
                const mp = Array.isArray(m.participant) ? m.participant[0] : m.participant
                return {
                  participantId: m.participant_id,
                  name: mp?.name || 'Member',
                  githubUsername: mp?.github_username || null,
                  role: m.role,
                }
              }),
            }
          : null

        const { data: teamEntries } = await sb
          .from('sprint_entries')
          .select('id, week, project_title, summary, repo_url, live_demo_url, video_url, bom_cost_inr, status, reviewer_note, review_feedback, repo_checks, feature_consent, public_listing_consent, ai_used, ai_disclosure, submitted_at, updated_at, accepted_at')
          .eq('team_id', membership.team_id)
          .order('week', { ascending: true })
        entries = teamEntries ?? []
      } else {
        const { data: leadEntries } = await sb
          .from('sprint_entries')
          .select('id, week, project_title, summary, repo_url, live_demo_url, video_url, bom_cost_inr, status, reviewer_note, review_feedback, repo_checks, feature_consent, public_listing_consent, ai_used, ai_disclosure, submitted_at, updated_at, accepted_at')
          .eq('lead_participant_id', p.id)
          .order('week', { ascending: true })
        entries = leadEntries ?? []
      }
    }

    return {
      configured,
      user: {
        authUserId: session.authUserId,
        participantId: p?.id ?? null,
        email: session.email,
        githubLinked: session.githubLinked,
        githubId: session.githubId,
        githubUsername: session.githubUsername,
        githubProfileUrl: session.githubProfileUrl,
        providers: session.providers,
        registered: Boolean(p?.id),
        isReviewer,
        displayName: p?.full_name || p?.name,
        handle: p?.handle,
      },
      participant: p
        ? {
            id: p.id,
            handle: p.handle,
            passportNumber: p.passport_number,
            name: p.full_name || p.name,
            city: p.city,
            district: p.district,
            githubUsername: p.github_username,
            teamType: p.team_type,
            teamName: p.team_name,
            partnerGithubUsername: p.partner_github_username,
            buildAthonPref: p.build_athon_pref,
            publicListingConsent: p.public_listing_consent,
            featureConsent: p.feature_consent,
            disqualified: p.disqualified || p.participation_status === 'disqualified',
          }
        : null,
      team,
      entries,
    }
  } catch {
    return {
      configured,
      user: {
        authUserId: session.authUserId,
        participantId: null,
        email: session.email,
        githubLinked: session.githubLinked,
        githubId: session.githubId,
        githubUsername: session.githubUsername,
        githubProfileUrl: session.githubProfileUrl,
        providers: session.providers,
        registered: false,
        isReviewer,
      },
      participant: null,
      team: null,
      entries: [],
    }
  }
})
