/** Bootstrap owner only: make someone an organizer or remove them. The owner's own row never changes. */
export default defineEventHandler(async (event) => {
  const me = await requireBootstrapOwner(event)
  const body = await readJsonBodyLimited<{ clerk_user_id?: unknown, organizer?: unknown }>(event, 1024)
  const id = typeof body?.clerk_user_id === 'string' ? body.clerk_user_id : ''
  if (!id || typeof body?.organizer !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid request' })
  }
  if (id === me.id) throw createError({ statusCode: 400, statusMessage: 'The owner cannot be changed' })

  const { meta } = await useD1(event)
    .prepare(
      `UPDATE admin_users SET organizer = ?, via_bootstrap = 0, decided_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), decided_by = ?
       WHERE clerk_user_id = ?`,
    )
    .bind(body.organizer ? 1 : 0, me.email, id)
    .run()
  if (!meta.changes) throw createError({ statusCode: 404, statusMessage: 'User not found' })
  return { ok: true }
})
