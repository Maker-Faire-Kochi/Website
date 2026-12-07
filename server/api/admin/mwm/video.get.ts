import { presignGet, r2Configured } from '../../../utils/r2'

/** Organizers only: a 10-minute signed link to the proof attached to an entry. */
export default defineEventHandler(async (event) => {
  await requireConfiguredOwner(event)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { id } = getQuery(event)
  if (!validMwmId(id)) {
    throw createError({ statusCode: 400, statusMessage: 'An entry ID is required' })
  }
  const entry = await useD1(event).prepare('SELECT proof_video_key FROM mwm_entries WHERE id = ?')
    .bind(id).first<{ proof_video_key: string | null }>()
  if (!entry?.proof_video_key) throw mwmNotFound()
  if (!r2Configured()) throw createError({ statusCode: 503, statusMessage: 'Video storage is not configured' })

  return { url: await presignGet(entry.proof_video_key) }
})
