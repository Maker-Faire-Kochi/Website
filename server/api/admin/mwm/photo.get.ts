import { presignGet, r2Configured } from '../../../utils/r2'

/** Organizers only: a 10-minute signed link to a participant's passport photo. */
export default defineEventHandler(async (event) => {
  await requireConfiguredOwner(event)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { participant } = getQuery(event)
  if (!validMwmId(participant)) {
    throw createError({ statusCode: 400, statusMessage: 'A participant ID is required' })
  }
  const row = await useD1(event).prepare('SELECT photo_key FROM mwm_participants WHERE id = ?')
    .bind(participant).first<{ photo_key: string | null }>()
  if (!row?.photo_key) throw mwmNotFound()
  if (!r2Configured()) throw createError({ statusCode: 503, statusMessage: 'Photo storage is not configured' })

  return { url: await presignGet(row.photo_key) }
})
