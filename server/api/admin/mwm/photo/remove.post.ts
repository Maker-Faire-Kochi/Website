import { deletePhoto, photoBucket } from '../../../../utils/photoStore'

/** Organizers only: remove an inappropriate passport photo. */
export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const { participant } = await readJsonBodyLimited<{ participant?: unknown }>(event, 1024) || {}
  if (!validMwmId(participant)) {
    throw createError({ statusCode: 400, statusMessage: 'A participant ID is required' })
  }
  const db = useD1(event)
  const row = await db.prepare('SELECT photo_key FROM mwm_participants WHERE id = ?')
    .bind(participant).first<{ photo_key: string | null }>()
  if (!row?.photo_key) throw mwmNotFound()
  const { meta } = await db.prepare(
    'UPDATE mwm_participants SET photo_key = NULL, photo_updated_at = NULL WHERE id = ? AND photo_key = ?',
  ).bind(participant, row.photo_key).run()
  if (!meta.changes) throw mwmConflict('This photo changed. Refresh and try again.')
  await deletePhoto(photoBucket(event), row.photo_key)
  return { ok: true }
})
