import { hasControlChars, normalizeSpace } from '../../../../shared/sprint/validate'
import { readJsonBodyLimited } from '../../../utils/readJsonBody'
import { sendSprintReviewMail } from '../../../utils/sprintMailer'
import {
  assertSameOrigin,
  isReviewerUsername,
  isSprintDbConfigured,
  requireSprintSession,
} from '../../../utils/sprintSecurity'
import { useSupabaseService } from '../../../utils/supabase'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const session = await requireSprintSession(event)
  const allowed = await isReviewerUsername(session.githubUsername)
  if (!allowed) {
    throw createError({ statusCode: 403, statusMessage: 'Reviewer access required.' })
  }

  if (!isSprintDbConfigured()) {
    throw createError({ statusCode: 503, statusMessage: 'Database is not configured.' })
  }

  const body = await readJsonBodyLimited<{
    entryId?: unknown
    decision?: unknown
    note?: unknown
  }>(event, 8 * 1024)

  const entryId = typeof body?.entryId === 'string' ? body.entryId.trim() : ''
  if (!UUID_RE.test(entryId)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid entry ID.' })
  }

  const decision = body?.decision
  if (
    decision !== 'accepted' &&
    decision !== 'requires_action' &&
    decision !== 'rejected' &&
    decision !== 'spam_strike'
  ) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid review decision.' })
  }

  const note = normalizeSpace(body?.note)
  if (hasControlChars(note) || note.length > 1000) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid reviewer note.' })
  }

  if (decision !== 'accepted' && note.length < 5) {
    throw createError({ statusCode: 400, statusMessage: 'A reviewer note (at least 5 characters) is mandatory when requesting changes, rejecting, or issuing a spam strike.' })
  }

  const sb = useSupabaseService()
  const { data: entry } = await sb
    .from('sprint_entries')
    .select(`
      id, week, project_title, lead_participant_id, team_id, status,
      lead:sprint_participants!sprint_entries_lead_participant_id_fkey(id, name, email, handle, spam_strikes)
    `)
    .eq('id', entryId)
    .maybeSingle()

  if (!entry) {
    throw createError({ statusCode: 404, statusMessage: 'Submission not found.' })
  }

  const lead = Array.isArray(entry.lead) ? entry.lead[0] : entry.lead
  const nowIso = new Date().toISOString()
  const previousStatus = entry.status
  const nextStatus = decision === 'accepted'
    ? 'accepted'
    : decision === 'requires_action'
      ? 'requires_action'
      : 'rejected'

  const { error: updErr } = await sb
    .from('sprint_entries')
    .update({
      status: nextStatus,
      reviewer_note: note || null,
      review_feedback: note || null,
      reviewed_by: session.githubUsername,
      reviewed_at: nowIso,
      accepted_at: decision === 'accepted' ? nowIso : null,
      updated_at: nowIso,
    })
    .eq('id', entry.id)

  if (updErr) {
    throw createError({ statusCode: 500, statusMessage: 'Failed to update entry status.' })
  }

  await sb.from('sprint_review_log').insert({
    entry_id: entry.id,
    reviewer_github_username: session.githubUsername || session.authUserId,
    action: decision,
    previous_status: previousStatus,
    new_status: nextStatus,
    note: note || null,
  })

  if (decision === 'accepted') {
    const { data: members } = await sb
      .from('sprint_entry_members')
      .select('participant_id, github_username')
      .eq('entry_id', entry.id)

    const participantIds = new Set<string>()
    if (entry.lead_participant_id) participantIds.add(entry.lead_participant_id)
    for (const m of members ?? []) {
      if (m.participant_id) participantIds.add(m.participant_id)
      else {
        const { data: p } = await sb
          .from('sprint_participants')
          .select('id')
          .ilike('github_username', m.github_username)
          .maybeSingle()
        if (p?.id) participantIds.add(p.id)
      }
    }

    const stampRows = Array.from(participantIds).map(pid => ({
      participant_id: pid,
      team_id: entry.team_id ?? null,
      week: entry.week,
      entry_id: entry.id,
      stamped_at: nowIso,
    }))

    if (stampRows.length > 0) {
      await sb
        .from('sprint_stamps')
        .upsert(stampRows, { onConflict: 'participant_id,week', ignoreDuplicates: true })
    }
  } else if (decision === 'spam_strike' && lead?.id) {
    const nextStrikes = (lead.spam_strikes ?? 0) + 1
    await sb
      .from('sprint_participants')
      .update({
        spam_strikes: nextStrikes,
        disqualified: nextStrikes >= 2,
        participation_status: nextStrikes >= 2 ? 'disqualified' : 'active',
        updated_at: nowIso,
      })
      .eq('id', lead.id)
  }

  if (lead?.email && (decision === 'accepted' || decision === 'requires_action' || decision === 'rejected')) {
    await sendSprintReviewMail({
      to: lead.email,
      name: lead.name || 'Maker',
      projectTitle: entry.project_title,
      week: entry.week,
      decision,
      note: note || undefined,
      passportHandle: lead.handle || undefined,
    })
  }

  return { ok: true, status: nextStatus }
})
