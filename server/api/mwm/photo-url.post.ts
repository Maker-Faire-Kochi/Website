import { photoKeyPrefix, validatePhotoUpload } from '../../../shared/mwm/photo'
import { presignPut, r2Configured } from '../../utils/r2'

/** A create-only PUT for the caller's own passport photo. Needs R2, not the proof-video flag. */
export default defineEventHandler(async (event) => {
  const { participant } = await requireMwmParticipant(event, false)
  if (!r2Configured()) throw createError({ statusCode: 503, statusMessage: 'Photo upload is not available' })
  const checked = validatePhotoUpload(await readJsonBodyLimited<{ contentType?: unknown, size?: unknown }>(event, 1024))
  if (!checked.ok) throw createError({ statusCode: 400, statusMessage: checked.error })
  const { contentType, size, ext } = checked.data
  const key = `${photoKeyPrefix(participant.id)}${crypto.randomUUID()}.${ext}`
  const url = await presignPut(key, contentType, size, { createOnly: true })
  return { url, key, headers: { 'Content-Type': contentType, 'If-None-Match': '*' } }
})
