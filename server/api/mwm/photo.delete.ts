import { deletePhoto, photoBucket } from '../../utils/photoStore'

/** Remove the caller's own passport photo. */
export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event, false)
  const key = participant.photo_key
  if (!key) return { ok: true }
  const { meta } = await db.prepare(
    'UPDATE mwm_participants SET photo_key = NULL, photo_updated_at = NULL WHERE id = ? AND photo_key = ?',
  ).bind(participant.id, key).run()
  if (!meta.changes) throw mwmConflict('Your photo changed in another tab. Refresh and try again.')
  await deletePhoto(photoBucket(event), key)
  return { ok: true }
})
