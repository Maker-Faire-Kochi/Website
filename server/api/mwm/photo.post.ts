import { photoKeyPrefix, PASSPORT_PHOTO, sniffPhotoType } from '../../../shared/mwm/photo'
import { deletePhoto, photoBucket } from '../../utils/photoStore'

/**
 * Save the caller's passport photo. The browser sends the cropped WebP/JPEG (<= 2 MB) as the raw
 * body; the Worker checks its real format and writes it through the R2 binding.
 */
export default defineEventHandler(async (event) => {
  const { db, participant } = await requireMwmParticipant(event, false)
  const bucket = photoBucket(event)
  const declared = (getRequestHeader(event, 'content-type') || '').split(';')[0]!.trim().toLowerCase()
  if (!Object.hasOwn(PASSPORT_PHOTO.types, declared)) {
    throw createError({ statusCode: 415, statusMessage: 'Upload a WebP or JPEG photo' })
  }
  const bytes = await readBodyBytesLimited(event, PASSPORT_PHOTO.maxBytes)
  if (!bytes.length) throw createError({ statusCode: 400, statusMessage: 'The photo is empty' })
  if (sniffPhotoType(bytes) !== declared) throw createError({ statusCode: 400, statusMessage: 'That file is not a WebP or JPEG photo' })

  const key = `${photoKeyPrefix(participant.id)}${crypto.randomUUID()}.${PASSPORT_PHOTO.types[declared]}`
  await bucket.put(key, bytes, { httpMetadata: { contentType: declared } })

  // Guard on the previous key so two tabs cannot orphan each other's upload.
  const { meta } = await db.prepare(
    `UPDATE mwm_participants SET photo_key = ?, photo_updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ? AND photo_key IS ?`,
  ).bind(key, participant.id, participant.photo_key).run()
  if (!meta.changes) {
    await deletePhoto(bucket, key)
    throw mwmConflict('Your photo changed in another tab. Refresh and try again.')
  }
  if (participant.photo_key) await deletePhoto(bucket, participant.photo_key)
  return { ok: true }
})
