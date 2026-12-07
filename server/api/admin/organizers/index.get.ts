import type { AdminUserRow } from '../../../../shared/admin/types'

/** Any organizer may see who has (or wants) admin access; only the owner can change it. */
export default defineEventHandler(async (event) => {
  const me = await requireConfiguredOwner(event, true)
  const ownerId = me.isOwner ? me.id : null
  const { results } = await useD1(event)
    .prepare('SELECT * FROM admin_users ORDER BY organizer ASC, requested_at DESC')
    .all<Omit<AdminUserRow, 'organizer' | 'owner'> & { organizer: number }>()
  return {
    canEdit: ownerId !== null,
    users: results.map((r): AdminUserRow => ({ ...r, organizer: r.organizer === 1, owner: r.clerk_user_id === ownerId })),
  }
})
