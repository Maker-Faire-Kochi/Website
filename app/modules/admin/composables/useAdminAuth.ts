import { computed, ref } from 'vue'
import { useClerkLazy, type ClerkInstance } from '~/composables/useClerkLazy'

export { clerkAppearance } from '~/composables/useClerkLazy'

type AdminSession = { userId: string, organizer: boolean, email: string, isOwner: boolean, requested: boolean, denied: boolean }

/** Module-level: one sign-in state for the whole admin area. */
const ready = ref(false)
const userId = ref<string | null>(null)
const signedIn = computed(() => !!userId.value)
const email = ref('')
const requested = ref(false)
const denied = ref(false)
/** May use the admin: an approved organizer (admin_users.organizer = 1) or the bootstrap owner. */
const isOwner = ref(false)
/** The bootstrap owner (NUXT_ADMIN_OWNER_EMAIL): the only one who can approve organizers. */
const isBootstrapOwner = ref(false)
/** False when this deploy has no Clerk publishable key (admin locked, public site unaffected). */
const configured = ref(true)
/** False when clerk-js could not be loaded (network, blocked script). */
const available = ref(false)

let listening: ClerkInstance | null = null
let sessionRequest = 0

function clearAuthorization() {
  isOwner.value = false
  isBootstrapOwner.value = false
  requested.value = false
  denied.value = false
}

function setUser(user: ClerkInstance['user']) {
  const id = user?.id ?? null
  if (id === userId.value) return false
  sessionRequest++
  ready.value = false
  clearAuthorization()
  email.value = user?.primaryEmailAddress?.emailAddress ?? ''
  userId.value = id
  return true
}

async function loadClerk(): Promise<ClerkInstance | null> {
  if (import.meta.server) return null
  if (listening) return listening
  const lazy = useClerkLazy()
  configured.value = lazy.configured
  const clerk = await lazy.load()
  available.value = !!clerk
  if (clerk && clerk !== listening) {
    listening = clerk
    // Session ended or changed elsewhere (another tab, expiry): re-check ownership.
    setUser(clerk.user)
    clerk.addListener(({ user }) => {
      if (setUser(user)) void refresh()
    })
  }
  return clerk
}

/** Re-read the Clerk session and ask the server whether it is the owner. */
async function refresh(): Promise<void> {
  const clerk = await loadClerk()
  setUser(clerk?.user)
  const id = userId.value
  if (!clerk || !id) {
    ready.value = true
    return
  }

  const request = ++sessionRequest
  const current = () => request === sessionRequest && clerk.user?.id === id
  try {
    // Refreshes the short-lived `__session` cookie the same-origin /api/admin/** calls carry.
    await clerk.session?.getToken()
    if (!current()) return
    const res = await $fetch<AdminSession>('/api/admin/session', { cache: 'no-store' })
    if (current()) {
      if (res.userId === id) applySession(res)
      else clearAuthorization()
    }
  } catch {
    if (current()) clearAuthorization()
  } finally {
    if (current()) ready.value = true
  }
}

function applySession(res: AdminSession): void {
  isOwner.value = res.organizer === true
  isBootstrapOwner.value = res.isOwner === true
  requested.value = res.requested === true
  denied.value = res.denied === true
  email.value = res.email
}

async function enroll(): Promise<void> {
  const clerk = await loadClerk()
  const id = userId.value
  const request = sessionRequest
  const current = () => !!id && clerk?.user?.id === id && request === sessionRequest
  if (!current()) return
  await clerk?.session?.getToken()
  if (!current()) return
  const res = await $fetch<AdminSession>('/api/admin/enroll', { method: 'POST' })
  if (current() && res.userId === id) applySession(res)
}

/** Sign out of Clerk and go to the lock screen. */
async function signOut(): Promise<void> {
  const clerk = await loadClerk()
  setUser(null)
  const redirectUrl = '/admin/login?reason=signedout'
  if (clerk) await clerk.signOut({ redirectUrl })
  else await navigateTo(redirectUrl)
}

/**
 * /admin auth (organizers only). Browser-only (admin routes are `ssr: false`).
 * API calls need nothing extra: plain same-origin `$fetch('/api/admin/...')`
 * carries Clerk's `__session` cookie, which `requireConfiguredOwner` checks.
 */
export function useAdminAuth() {
  return { userId, ready, signedIn, email, isOwner, isBootstrapOwner, requested, denied, configured, available, signOut, refresh, enroll }
}
