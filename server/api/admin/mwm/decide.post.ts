import { MAX_LEN } from '../../../../shared/mwm/validate'
import type { EntryRow, RepoCheck } from '../../../../shared/mwm/types'
import { checkMwmRepository } from '../../../utils/mwmGithub'

const reasons = new Set(['copied', 'spam', 'incomplete', 'other'])

export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const body = await readJsonBodyLimited<{
    id?: unknown, revision?: unknown, decision?: unknown, reason?: unknown, note?: unknown, override_repo_check?: unknown
  }>(event, 16 * 1024)

  const { id, revision, decision, reason, note, override_repo_check: override } = body || {}
  if (!validMwmId(id) || !validRevision(revision) ||
    (decision !== 'accepted' && decision !== 'requires_action' && decision !== 'rejected') ||
    (override !== undefined && typeof override !== 'boolean') ||
    (decision === 'rejected' ? typeof reason !== 'string' || !reasons.has(reason) : reason != null && reason !== '') ||
    (note != null && (typeof note !== 'string' || note.includes('\0') || [...note.trim()].length > MAX_LEN.long))) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid review decision' })
  }
  const db = useD1(event)
  let repoCheck: RepoCheck | null = null
  let reviewNote = typeof note === 'string' ? note.trim() : ''
  if (decision === 'accepted') {
    const entry = await db.prepare('SELECT repo_url FROM mwm_entries WHERE id = ? AND revision = ?')
      .bind(id, revision).first<Pick<EntryRow, 'repo_url'>>()
    if (!entry) throw mwmConflict('The entry changed. Refresh and try again.')
    const result = await checkMwmRepository(entry.repo_url, useRuntimeConfig(event).githubToken, override === true)
    if (result === 409) throw mwmConflict('Repository is not public or has no README')
    if (result === 503) throw createError({ statusCode: 503, statusMessage: 'GitHub repository check unavailable' })
    repoCheck = result
    if (result === 'overridden') {
      reviewNote = [reviewNote, 'repo check overridden'].filter(Boolean).join('\n')
      if ([...reviewNote].length > MAX_LEN.long) {
        throw createError({ statusCode: 400, statusMessage: 'Shorten the review note to make room for the repo override record' })
      }
    }
  }
  const reviewedAt = new Date().toISOString()
  const update = db.prepare(
    `UPDATE mwm_entries SET status = ?, reject_reason = ?, reviewer_note = ?, repo_checks = ?, reviewed_by = ?,
       reviewed_at = ?, revision = revision + 1, updated_at = ?
     WHERE id = ? AND revision = ?`,
  ).bind(decision, decision === 'rejected' ? reason : null, reviewNote || null, repoCheck ? JSON.stringify(repoCheck) : null,
    organizer.email, reviewedAt, reviewedAt, id, revision)
  // Close pending invitations before acceptance locks the roster. Both writes check the same revision.
  const { meta } = decision === 'accepted'
    ? (await db.batch([db.prepare(
      `UPDATE mwm_entry_members SET state = 'revoked'
       WHERE entry_id = ? AND state = 'invited'
         AND EXISTS (SELECT 1 FROM mwm_entries WHERE id = ? AND revision = ? AND status != 'accepted')`,
    ).bind(id, id, revision), update]))[1]!
    : await update.run()
  if (!meta.changes) throw mwmConflict('The entry changed. Refresh and try again.')
  return { ok: true, id, revision: revision + 1, repoCheck }
})
