import { PASSPORT_PHOTO } from '../../../shared/mwm/photo'
import { r2Configured, r2GetObject } from '../../utils/r2'

/**
 * The caller's OWN passport photo bytes, same-origin, so the private passport can draw it onto a
 * canvas without tainting it (a signed R2 URL is cross-origin). No participant id or key is read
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
  if (!r2Configured()) throw createError({ statusCode: 503, statusMessage: 'Photo storage is not configured' })

  const object = await r2GetObject(participant.photo_key)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'No passport photo' })
  setResponseHeader(event, 'Content-Type',
    Object.hasOwn(PASSPORT_PHOTO.types, object.contentType) ? object.contentType : 'application/octet-stream')
  if (object.size) setResponseHeader(event, 'Content-Length', Number(object.size))
  return sendStream(event, object.body)
})
