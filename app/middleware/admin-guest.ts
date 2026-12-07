/** Login page: the signed-in owner skips straight to the dashboard (or `?next`). */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const { useAdminAuth } = await import('~/modules/admin/composables/useAdminAuth')
  const auth = useAdminAuth()
  await auth.refresh()
  if (!auth.isOwner.value) return

  const next = to.query.next
  return navigateTo(typeof next === 'string' && next.startsWith('/admin') && !next.startsWith('/admin/login') ? next : '/admin')
})
