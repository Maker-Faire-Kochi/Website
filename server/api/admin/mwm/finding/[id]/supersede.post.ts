export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const organizer = await requireConfiguredOwner(event)
  await limitMwmAccount(event, organizer.id)
  const id = getRouterParam(event, 'id')
  if (!validMwmId(id)) throw mwmNotFound()

  const { meta } = await useD1(event).prepare(
    `UPDATE mwm_findings SET superseded_at = ?, superseded_by = ? WHERE id = ? AND superseded_at IS NULL`,
  ).bind(new Date().toISOString(), organizer.email, id).run()
  if (!meta.changes) throw mwmConflict('This finding is unavailable or has already been superseded')
  return { ok: true }
})
