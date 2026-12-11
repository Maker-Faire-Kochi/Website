import { PASSPORT_PHOTO } from '../../../../shared/mwm/photo'
import { photoBucket } from '../../../utils/photoStore'

/** Organizers only: a participant's passport photo bytes, same-origin (the admin <img> source). */
export default defineEventHandler(async (event) => {
  await requireConfiguredOwner(event)
  setResponseHeaders(event, {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  const { participant } = getQuery(event)
  if (!validMwmId(participant)) {
    throw createError({ statusCode: 400, statusMessage: 'A participant ID is required' })
  }
  const row = await useD1(event).prepare('SELECT photo_key FROM mwm_participants WHERE id = ?')
    .bind(participant).first<{ photo_key: string | null }>()
  if (!row?.photo_key) throw mwmNotFound()

  const object = await photoBucket(event).get(row.photo_key)
  if (!object) throw mwmNotFound()
  const contentType = object.httpMetadata?.contentType || ''
  setResponseHeader(event, 'Content-Type',
    Object.hasOwn(PASSPORT_PHOTO.types, contentType) ? contentType : 'application/octet-stream')
  setResponseHeader(event, 'Content-Length', object.size)
  return sendStream(event, object.body)
})
