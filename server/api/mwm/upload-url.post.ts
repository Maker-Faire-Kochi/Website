import { PROOF_VIDEO, weekIsOpen } from '../../../shared/mwm/schedule'
import { presignPut, r2Configured } from '../../utils/r2'

/** Hands out a create-only PUT, scoped to the caller's draft or existing entry. */
export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event)
  const uploads: unknown = useRuntimeConfig(event).public.mwm.uploads
  if ((uploads !== true && uploads !== 'true') || !r2Configured()) {
    throw createError({ statusCode: 503, statusMessage: 'Video upload is not available' })
  }
  const body = await readJsonBodyLimited<{ week?: unknown, contentType?: unknown, size?: unknown, entryId?: unknown }>(
    event, 8 * 1024,
  )
  const { weeks, deadline } = await readMwmSprint(db)
  const week = weeks.find((item) => item.id === body?.week)
  const { contentType, size, entryId } = body || {}
  if (!week || !weekIsOpen(week, new Date(), deadline)) {
    throw createError({ statusCode: 400, statusMessage: 'Choose an open challenge week' })
  }
  if (typeof contentType !== 'string' || !Object.hasOwn(PROOF_VIDEO.types, contentType)
    || typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > PROOF_VIDEO.maxBytes) {
    throw createError({ statusCode: 400, statusMessage: 'Choose an MP4, WebM or MOV video up to 500 MB' })
  }
  if (entryId !== undefined && !validMwmId(entryId)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid entry ID' })
  }
  if (entryId !== undefined) {
    const entry = await getMwmLeadEntry(db, entryId, participant.id)
    if (!entry || entry.week !== week.id) throw mwmNotFound()
    if (entry.status === 'accepted') throw mwmConflict()
  }
  const draftId = entryId === undefined ? crypto.randomUUID() : null
  const key = `proof/w${week.id}/${entryId ?? draftId}/${crypto.randomUUID()}.${PROOF_VIDEO.types[contentType]}`
  const now = mwmSubmissionTime(deadline)
  const url = await presignPut(key, contentType, size, { createOnly: true })
  const { meta } = await db.prepare(
    `INSERT INTO mwm_upload_intents (key, participant_id, week, entry_id, draft_id, content_type, size, expires_at)
     SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE ${mwmActiveGuard([participant.id])}
       AND (? IS NULL OR EXISTS (SELECT 1 FROM mwm_entries WHERE id = ? AND status != 'accepted'))`,
  ).bind(key, participant.id, week.id, entryId ?? null, draftId, contentType, size,
    new Date(now.getTime() + 24 * 60 * 60_000).toISOString(), participant.id, entryId ?? null, entryId ?? null).run()
  if (!meta.changes) throw mwmConflict()
  return { url, key, ...(draftId ? { draftId } : {}), headers: { 'Content-Type': contentType, 'If-None-Match': '*' } }
})
