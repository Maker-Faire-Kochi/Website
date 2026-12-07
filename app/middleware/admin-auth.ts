/** /admin is for organizers: a Clerk session the server finds approved in admin_users. */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const { useAdminAuth } = await import('~/modules/admin/composables/useAdminAuth')
  const auth = useAdminAuth()
  await auth.refresh()

  if (!auth.configured.value) {
    return navigateTo({ path: '/admin/login', query: { reason: 'config' } })
  }
  if (!auth.signedIn.value) {
    return navigateTo({ path: '/admin/login', query: { next: to.fullPath } })
  }
  if (!auth.isOwner.value) {
    return navigateTo({ path: '/admin/login', query: { reason: 'pending' } })
  }
})
