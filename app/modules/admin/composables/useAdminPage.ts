import { inject, onMounted, onScopeDispose, ref, watch, type InjectionKey, type Ref } from 'vue'
import type { useAdminAuth } from './useAdminAuth'

export const adminRouteAccessKey: InjectionKey<Readonly<Ref<boolean>>> = Symbol('admin-route-access')

export function useAdminPage(
  { userId, ready, isOwner }: ReturnType<typeof useAdminAuth>,
  next: string,
  clear: () => void,
  load: () => Promise<void>,
) {
  const access = inject(adminRouteAccessKey, () => ref(true), true)
  let account = new AbortController()
  function reset() {
    account.abort()
    account = new AbortController()
    clear()
  }

  watch(userId, reset, { flush: 'sync' })
  watch(access, allowed => {
    if (!allowed) reset()
  }, { flush: 'sync' })
  function sync() {
    if (!access.value || !ready.value) return
    if (userId.value && isOwner.value) {
      void load()
    } else {
      reset()
      void navigateTo({ path: '/admin/login', query: userId.value ? { reason: 'pending' } : { next } })
    }
  }
  onMounted(sync)
  watch([access, userId, ready, isOwner], sync)
  onScopeDispose(() => account.abort())

  return () => access.value && userId.value && ready.value && isOwner.value ? account.signal : undefined
}
