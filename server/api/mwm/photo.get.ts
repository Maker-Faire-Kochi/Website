import { PASSPORT_PHOTO } from '../../../shared/mwm/photo'
import { photoBucket } from '../../utils/photoStore'

/**
 * The caller's OWN passport photo bytes, same-origin, so the private passport can draw it onto a
 * canvas without tainting it. Also the <img> source for the passport book (`/me` returns this URL). No participant id or key is read
 * from the request: the key comes only from the signed-in caller's own row.
 *
 * Not `requireMwmParticipant`: that guard is for writes and demands an `Origin` header, which
 * browsers do not send on a same-origin GET. Same session check and per-user limit otherwise.
 */
export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  if (!mwmAccountsEnabled(event)) throw createError({ statusCode: 503, statusMessage: 'Registration opens soon' })
  const userId = await requireClerkUserId(event)
  await limitMwmAccount(event, userId)
  const participant = await getParticipantByClerk(useD1(event), userId)
  if (!participant) throw createError({ statusCode: 403, statusMessage: 'Register for Make with Makey first' })
  if (!participant.photo_key) throw createError({ statusCode: 404, statusMessage: 'No passport photo' })
  const object = await photoBucket(event).get(participant.photo_key)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'No passport photo' })
  const contentType = object.httpMetadata?.contentType || ''
  setResponseHeader(event, 'Content-Type',
    Object.hasOwn(PASSPORT_PHOTO.types, contentType) ? contentType : 'application/octet-stream')
  setResponseHeader(event, 'Content-Length', object.size)
  return sendStream(event, object.body)
})
