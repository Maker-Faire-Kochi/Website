import { onMounted, onScopeDispose, watch } from 'vue'
import type { useAdminAuth } from './useAdminAuth'

export function useAdminPage(
  { userId, ready, isOwner }: ReturnType<typeof useAdminAuth>,
  next: string,
  clear: () => void,
  load: () => Promise<void>,
) {
  let account = new AbortController()
  function reset() {
    account.abort()
    account = new AbortController()
    clear()
  }

  watch(userId, reset, { flush: 'sync' })
  function sync() {
    if (!ready.value) return
    if (userId.value && isOwner.value) {
      void load()
    } else {
      reset()
      void navigateTo({ path: '/admin/login', query: userId.value ? { reason: 'pending' } : { next } })
    }
  }
  onMounted(sync)
  watch([userId, ready, isOwner], sync)
  onScopeDispose(() => account.abort())

  return () => userId.value && ready.value && isOwner.value ? account.signal : undefined
}
