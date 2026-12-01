import { SPRINT_DEADLINE_ISO } from '../../../shared/sprint/constants'
import { parseGithubRepoUrl, validateSubmission } from '../../../shared/sprint/validate'
import { clientIp, rateLimited } from '../../utils/rateLimit'
import { readJsonBodyLimited } from '../../utils/readJsonBody'
import { getChallengeBrief } from '../../utils/sprintChallenges'
import { verifyGithubRepo } from '../../utils/sprintGithub'
import {
  assertSameOrigin,
  isSprintDbConfigured,
  requireSprintSession,
} from '../../utils/sprintSecurity'
import { useSupabaseService } from '../../utils/supabase'

function canonicalTeamKey(leadGithub: string, partnerGithub?: string): string {
  const users = [leadGithub.toLowerCase()]
  if (partnerGithub) users.push(partnerGithub.toLowerCase())
  users.sort()
  return users.join('+')
}

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const session = await requireSprintSession(event)

  const ip = clientIp(event)
  if (
    rateLimited(`sprint:submit:ip:${ip}`, 15, 60 * 60 * 1000) ||
    rateLimited(`sprint:submit:user:${session.authUserId}`, 12, 60 * 60 * 1000)
  ) {
    throw createError({ statusCode: 429, statusMessage: 'Too many submission requests. Please try again later.' })
  }

  if (!isSprintDbConfigured()) {
    throw createError({ statusCode: 503, statusMessage: 'Sprint submissions are not configured yet.' })
  }

  if (Date.now() > new Date(SPRINT_DEADLINE_ISO).getTime()) {
    throw createError({ statusCode: 403, statusMessage: 'The final submission deadline has passed.' })
  }

  const body = await readJsonBodyLimited<unknown>(event, 32 * 1024)
  const result = validateSubmission(body)
  if (!result.ok) {
    setResponseStatus(event, 400)
    return { ok: false, errors: result.errors }
  }
  const data = result.data

  const brief = await getChallengeBrief(data.week)
  if (!brief || !brief.unlocked) {
    throw createError({ statusCode: 403, statusMessage: 'This challenge has not unlocked yet.' })
  }

  if (
    data.partnerGithubUsername &&
    data.partnerGithubUsername.toLowerCase() === session.githubUsername.toLowerCase()
  ) {
    setResponseStatus(event, 400)
    return {
      ok: false,
      errors: { partnerGithubUsername: 'Partner GitHub username cannot be your own username.' },
    }
  }

  const sb = useSupabaseService()
  const { data: participant } = await sb
    .from('sprint_participants')
    .select('id, handle, github_username, disqualified, participation_status')
    .eq('auth_user_id', session.authUserId)
    .maybeSingle()

  if (!participant) {
    throw createError({ statusCode: 403, statusMessage: 'Please complete registration before submitting.' })
  }

  if (participant.disqualified || participant.participation_status === 'disqualified') {
    throw createError({ statusCode: 403, statusMessage: 'Your account is not eligible to submit.' })
  }

  const { data: membership } = await sb
    .from('sprint_team_members')
    .select('team_id')
    .eq('participant_id', participant.id)
    .maybeSingle()

  const parsedRepo = parseGithubRepoUrl(data.repoUrl)!
  const repoChecks = await verifyGithubRepo(data.repoUrl)
  const leadKey = participant.github_username || participant.handle || participant.id
  const teamKey = canonicalTeamKey(leadKey, data.partnerGithubUsername)

  const { data: existingEntry } = await sb
    .from('sprint_entries')
    .select('id, status, lead_participant_id')
    .eq('week', data.week)
    .eq('team_key', teamKey)
    .maybeSingle()

  if (existingEntry) {
    if (existingEntry.status === 'accepted' || existingEntry.status === 'rejected') {
      throw createError({ statusCode: 409, statusMessage: `This challenge entry is already ${existingEntry.status} and cannot be overwritten.` })
    }
    if (existingEntry.lead_participant_id !== participant.id) {
      throw createError({ statusCode: 403, statusMessage: 'Only the team lead who created this entry can update it.' })
    }

    const { data: updated, error: updateErr } = await sb
      .from('sprint_entries')
      .update({
        team_id: membership?.team_id ?? null,
        project_title: data.projectTitle,
        summary: data.summary,
        repo_url: data.repoUrl,
        repository_owner: parsedRepo.owner,
        repository_name: parsedRepo.repo,
        live_demo_url: data.liveDemoUrl ?? null,
        video_url: data.videoUrl,
        bom_cost_inr: data.bomCostInr,
        status: 'pending_review',
        feature_consent: data.featureConsent,
        public_listing_consent: data.publicListingConsent,
        checklist_confirmed: data.checklistConfirmed,
        repo_checks: repoChecks,
        ai_used: data.aiUsed,
        ai_disclosure: data.aiDisclosure ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingEntry.id)
      .select('id, week, status, submitted_at, updated_at, repo_checks')
      .single()

    if (updateErr || !updated) {
      throw createError({ statusCode: 500, statusMessage: 'Could not update submission.' })
    }

    return { ok: true, entry: updated, resubmitted: true }
  }

  const memberUsernames = [leadKey.toLowerCase()]
  if (data.partnerGithubUsername) memberUsernames.push(data.partnerGithubUsername.toLowerCase())

  const { data: conflicts } = await sb
    .from('sprint_entry_members')
    .select('github_username')
    .eq('week', data.week)
    .in('github_username', memberUsernames)

  if (conflicts && conflicts.length > 0) {
    setResponseStatus(event, 409)
    return {
      ok: false,
      errors: {
        form: `A member (${conflicts.map(c => c.github_username).join(', ')}) already belongs to another team for Week ${data.week}.`,
      },
    }
  }

  const { data: created, error: insertErr } = await sb
    .from('sprint_entries')
    .insert({
      week: data.week,
      lead_participant_id: participant.id,
      team_id: membership?.team_id ?? null,
      team_key: teamKey,
      project_title: data.projectTitle,
      summary: data.summary,
      repo_url: data.repoUrl,
      repository_owner: parsedRepo.owner,
      repository_name: parsedRepo.repo,
      live_demo_url: data.liveDemoUrl ?? null,
      video_url: data.videoUrl,
      bom_cost_inr: data.bomCostInr,
      status: 'pending_review',
      feature_consent: data.featureConsent,
      public_listing_consent: data.publicListingConsent,
      checklist_confirmed: data.checklistConfirmed,
      repo_checks: repoChecks,
      ai_used: data.aiUsed,
      ai_disclosure: data.aiDisclosure ?? null,
    })
    .select('id, week, status, submitted_at, updated_at, repo_checks')
    .single()

  if (insertErr || !created) {
    if (insertErr?.code === '23505') {
      setResponseStatus(event, 409)
      return { ok: false, errors: { form: 'An entry for this team and challenge already exists.' } }
    }
    console.error('[sprint/submit] insert failed', insertErr?.message)
    throw createError({ statusCode: 500, statusMessage: 'Could not save submission.' })
  }

  const membersToInsert: {
    entry_id: string
    week: number
    participant_id: string | null
    github_username: string
    role: 'lead' | 'partner'
  }[] = [
    {
      entry_id: created.id,
      week: data.week,
      participant_id: participant.id,
      github_username: leadKey.toLowerCase(),
      role: 'lead',
    },
  ]

  if (data.partnerGithubUsername) {
    const { data: partnerRow } = await sb
      .from('sprint_participants')
      .select('id')
      .ilike('github_username', data.partnerGithubUsername)
      .maybeSingle()

    membersToInsert.push({
      entry_id: created.id,
      week: data.week,
      participant_id: partnerRow?.id ?? null,
      github_username: data.partnerGithubUsername.toLowerCase(),
      role: 'partner',
    })
  }

  const { error: memErr } = await sb.from('sprint_entry_members').insert(membersToInsert)
  if (memErr) {
    await sb.from('sprint_entries').delete().eq('id', created.id)
    setResponseStatus(event, 409)
    return { ok: false, errors: { form: 'One of the team members already has an entry for this challenge.' } }
  }

  return { ok: true, entry: created, resubmitted: false }
})
