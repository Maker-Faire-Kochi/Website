import { computed, inject, onBeforeUnmount, onMounted, provide, ref, shallowRef, type InjectionKey } from 'vue'
import type { rewardsFor } from '~~/shared/mwm/rewards'
import type { ownPassport } from '~~/shared/mwm/publish'
import type { WeekId } from '~~/shared/mwm/schedule'
import type { EntryMemberRow, EntryRow, MwmInvitation, OwnParticipant } from '~~/shared/mwm/types'
import { useClerkLazy, type ClerkInstance } from '~/composables/useClerkLazy'
import { errorList } from './errors'

export type MwmEntry = Omit<EntryRow, 'reviewed_by'> & {
  roster: (Pick<EntryMemberRow, 'role' | 'state'> & { handle: string, name: string | null })[]
}

type Me = { enabled: false } | { enabled: true, signedIn: false } | ({
  enabled: true
  signedIn: true
  name: string
  email: string
  disqualified: boolean
  entries: MwmEntry[]
  invites: MwmInvitation[]
  /** Private passport photo: a 10-minute signed link, only ever in this owner-only response. */
  hasPhoto: boolean
  photoUrl: string | null
} & (
  { registered: false, participant: null, rewards: null, passport: null }
  | { registered: true, participant: OwnParticipant, rewards: ReturnType<typeof rewardsFor>, passport: ReturnType<typeof ownPassport> }
))

const KEY: InjectionKey<ReturnType<typeof provideMwmAccount>> = Symbol('mwm-account')
export const REGISTER_LINK = '/makewithmakey/register'
export const SUBMIT_LINK = '/makewithmakey/submit'
export const PASSPORT_LINK = '/makewithmakey/passport'

export function provideMwmAccount() {
  const config = useRuntimeConfig().public.mwm.accounts
  const launchEnabled = config === true || String(config) === 'true'
  const lazy = useClerkLazy()
  const me = shallowRef<Me | null>(null)
  const busy = ref(false)
  const errors = ref<string[]>([])
  const authErrors = ref<string[]>([])
  const authBusy = ref(false)
  const signInOpen = ref(false)
  const account = computed(() => me.value?.enabled && me.value.signedIn ? me.value : null)
  const enabled = computed(() => me.value?.enabled ?? launchEnabled)
  const openWeeks = useState<WeekId[] | null>('mwm-open-weeks', () => null)
  let clerk: ClerkInstance | null = null
  let stopListening: (() => void) | undefined
  let readVersion = 0
  let disposed = false
  let signingOut = false

  async function refresh() {
    const version = ++readVersion
    busy.value = true
    errors.value = []
    try {
      await clerk?.session?.getToken().catch(() => null)
      const next = await $fetch<Me>('/api/mwm/me', { credentials: 'same-origin', cache: 'no-store' })
      if (version !== readVersion) return false
      me.value = next
      if (next.enabled && next.signedIn) signInOpen.value = false
      return true
    } catch (error) {
      if (version === readVersion) errors.value = errorList(error, 'Could not check your account. Try again.')
      return false
    } finally {
      if (version === readVersion) busy.value = false
    }
  }

  async function startClerk() {
    const instance = await lazy.load()
    if (disposed || !instance || clerk) return instance
    clerk = instance
    let userId = clerk.user?.id
    stopListening = clerk.addListener(({ user }) => {
      if (user?.id === userId) return
      userId = user?.id
      readVersion++
      me.value = null
      if (!userId) signInOpen.value = false
      if (!signingOut) void refresh()
    })
    return instance
  }

  async function signIn() {
    if (!enabled.value || account.value || authBusy.value) return
    authBusy.value = true
    authErrors.value = []
    try {
      if (!await startClerk()) throw new Error('Clerk is unavailable')
      if (clerk?.user) await refresh()
      else signInOpen.value = true
    } catch (error) {
      authErrors.value = errorList(error, 'Could not load sign-in. Check your connection and try again.')
    } finally {
      authBusy.value = false
    }
  }

  async function signOut() {
    authBusy.value = true
    authErrors.value = []
    signingOut = true
    try {
      const instance = clerk ?? (hasClerkSessionHint() ? await startClerk() : null)
      if (!instance) throw new Error('Clerk is unavailable')
      const redirectUrl = '/makewithmakey'
      await instance.signOut(() => window.location.assign(redirectUrl), { redirectUrl })
    } catch (error) {
      authErrors.value = errorList(error, 'Could not sign out. Reload and try again.')
    } finally {
      signingOut = false
      authBusy.value = false
    }
  }

  // The first render is the signed-out shell, including on a returning browser.
  onMounted(async () => {
    if (launchEnabled && hasClerkSessionHint()) {
      busy.value = true
      await startClerk().catch(() => null)
    }
    if (!disposed) await refresh()
  })
  onBeforeUnmount(() => {
    disposed = true
    readVersion++
    stopListening?.()
  })

  const state = { account, enabled, openWeeks, busy, errors, authErrors, authBusy, signInOpen, refresh, signIn, signOut }
  provide(KEY, state)
  return state
}

export function useMwmAccount() {
  const account = inject(KEY, null)
  if (!account) throw new Error('Make with Makey account state needs the form layout')
  return account
}

function hasClerkSessionHint(): boolean {
  return document.cookie.split(';').some((cookie) => {
    const [name, value] = cookie.trim().split('=')
    return name === '__client_uat' && Number(value) > 0
  })
}
