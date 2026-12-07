import { STATUSES } from '../../../../shared/interest/constants'

const statuses = new Set<string>(STATUSES.map((s) => s.value))

/** Organizers only: a response's status is the only thing that can change (the D1 trigger agrees). */
export default defineEventHandler(async (event) => {
  await requireConfiguredOwner(event)
  const body = await readJsonBodyLimited<{ id?: unknown, status?: unknown }>(event, 1024)
  const id = typeof body?.id === 'string' ? body.id : ''
  const status = typeof body?.status === 'string' ? body.status : ''
  if (!id || !statuses.has(status)) throw createError({ statusCode: 400, statusMessage: 'Invalid status' })
  const { meta } = await useD1(event).prepare('UPDATE interest_responses SET status = ? WHERE id = ?').bind(status, id).run()
  if (!meta.changes) throw createError({ statusCode: 404, statusMessage: 'Response not found' })
  return { ok: true }
})
