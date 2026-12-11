import { isOwnPhotoKey, PASSPORT_PHOTO, validatePhotoUpload } from '../../../shared/mwm/photo'
import { r2Configured, r2Delete, r2ObjectExists } from '../../utils/r2'

/** Attach an uploaded photo to the caller's passport after checking the stored object. */
export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event, false)
  if (!r2Configured()) throw createError({ statusCode: 503, statusMessage: 'Photo upload is not available' })
  const { key } = await readJsonBodyLimited<{ key?: unknown }>(event, 1024) || {}
  if (!isOwnPhotoKey(key, participant.id)) throw createError({ statusCode: 400, statusMessage: 'Invalid photo' })
  if (key === participant.photo_key) return { ok: true }

  const stored = await r2ObjectExists(key, { metadata: true })
  if (!stored) throw createError({ statusCode: 400, statusMessage: 'Upload the photo before saving it' })
  const checked = validatePhotoUpload(stored)
  if (!checked.ok || !key.endsWith(`.${PASSPORT_PHOTO.types[stored.contentType]}`)) {
    await r2Delete(key)
    throw createError({ statusCode: 400, statusMessage: checked.ok ? 'Invalid photo' : checked.error })
  }

  // Guard on the previous key so two tabs cannot orphan each other's upload.
  const { meta } = await db.prepare(
    `UPDATE mwm_participants SET photo_key = ?, photo_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ? AND photo_key IS ?`,
  ).bind(key, participant.id, participant.photo_key).run()
  if (!meta.changes) {
    await r2Delete(key)
    throw mwmConflict('Your photo changed in another tab. Refresh and try again.')
  }
  if (participant.photo_key) await r2Delete(participant.photo_key)
  return { ok: true }
})
