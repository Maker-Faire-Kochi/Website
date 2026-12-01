import { validateRegistration } from '../../../shared/sprint/validate'
import { clientIp, rateLimited } from '../../utils/rateLimit'
import { readJsonBodyLimited } from '../../utils/readJsonBody'
import {
  assertSameOrigin,
  isSprintDbConfigured,
  requireSprintSession,
} from '../../utils/sprintSecurity'
import { useSupabaseService } from '../../utils/supabase'

function sanitizeHandle(username: string): string {
  const base = username.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  const trimmed = base.slice(0, 32)
  return trimmed.length >= 3 ? trimmed : `maker-${trimmed || 'user'}`
}

function generatePassportNumber(authUserId: string): string {
  const tail = authUserId.replace(/-/g, '').slice(-4).toUpperCase()
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `MWM-2027-${tail}${rand}`
}

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const session = await requireSprintSession(event)

  const ip = clientIp(event)
  if (
    rateLimited(`sprint:reg:ip:${ip}`, 10, 60 * 60 * 1000) ||
    rateLimited(`sprint:reg:user:${session.authUserId}`, 10, 60 * 60 * 1000)
  ) {
    throw createError({ statusCode: 429, statusMessage: 'Too many registration attempts. Please try again later.' })
  }

  if (!isSprintDbConfigured()) {
    throw createError({ statusCode: 503, statusMessage: 'Sprint registration is not configured yet.' })
  }

  const body = await readJsonBodyLimited<unknown>(event, 16 * 1024)
  const result = validateRegistration(body)
  if (!result.ok) {
    setResponseStatus(event, 400)
    return { ok: false, errors: result.errors }
  }

  const data = result.data
  const sb = useSupabaseService()
  const { data: existing } = await sb
    .from('sprint_participants')
    .select('id, handle, passport_number')
    .eq('auth_user_id', session.authUserId)
    .maybeSingle()

  const handle = existing?.handle || sanitizeHandle(data.githubUsername)
  const passportNumber = existing?.passport_number || generatePassportNumber(session.authUserId)
  const nowIso = new Date().toISOString()

  const row = {
    auth_user_id: session.authUserId,
    github_id: session.githubId,
    github_username: data.githubUsername,
    github_profile_url: `https://github.com/${data.githubUsername}`,
    github_verified_at: session.githubLinked ? nowIso : null,
    handle,
    passport_number: passportNumber,
    name: data.name,
    full_name: data.name,
    email: data.email,
    city: data.city,
    district: data.district,
    team_type: data.teamType,
    team_name: data.teamType === 'duo' ? data.teamName ?? null : null,
    partner_github_username: data.teamType === 'duo' ? data.partnerGithubUsername ?? null : null,
    build_athon_pref: data.buildAthonPref,
    public_listing_consent: data.publicListingConsent,
    feature_consent: data.featureConsent,
    privacy_acknowledged_at: nowIso,
    updated_at: nowIso,
  }

  const { data: saved, error } = await sb
    .from('sprint_participants')
    .upsert(row, { onConflict: 'auth_user_id' })
    .select('id, handle, passport_number, name, city, district, github_username, team_type, team_name, partner_github_username, build_athon_pref, public_listing_consent, feature_consent')
    .single()

  if (error || !saved) {
    console.error('[sprint/register] upsert failed', error?.message)
    throw createError({ statusCode: 500, statusMessage: 'Could not save registration.' })
  }

  const teamName = data.teamType === 'duo' && data.teamName
    ? data.teamName
    : `${data.name} (${handle})`.slice(0, 60)

  const { data: existingMember } = await sb
    .from('sprint_team_members')
    .select('team_id')
    .eq('participant_id', saved.id)
    .maybeSingle()

  if (existingMember?.team_id) {
    await sb
      .from('sprint_teams')
      .update({ team_name: teamName, team_type: data.teamType, updated_at: nowIso })
      .eq('id', existingMember.team_id)
      .eq('team_leader_id', saved.id)
  } else {
    const { data: newTeam } = await sb
      .from('sprint_teams')
      .insert({
        team_name: teamName,
        team_type: data.teamType,
        team_leader_id: saved.id,
      })
      .select('id')
      .single()

    if (newTeam?.id) {
      await sb.from('sprint_team_members').insert({
        team_id: newTeam.id,
        participant_id: saved.id,
        role: 'leader',
      })
    }
  }

  return {
    ok: true,
    participant: {
      id: saved.id,
      handle: saved.handle,
      passportNumber: saved.passport_number,
      name: saved.name,
      city: saved.city,
      district: saved.district,
      githubUsername: saved.github_username,
      teamType: saved.team_type,
      teamName: saved.team_name,
      partnerGithubUsername: saved.partner_github_username,
      buildAthonPref: saved.build_athon_pref,
      publicListingConsent: saved.public_listing_consent,
      featureConsent: saved.feature_consent,
    },
  }
})
