<script setup lang="ts">
import { useSprintSupabase } from '~/composables/useSprintAuth'

definePageMeta({ layout: 'sprint-sheet' })

useHead({
  title: 'Signing in — Make with Makey',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})

const route = useRoute()
const errorMsg = ref('')

function safeNext(raw: unknown): string {
  if (typeof raw !== 'string') return '/makewithmakey/register'
  const t = raw.trim()
  if (!t.startsWith('/makewithmakey') || t.startsWith('//') || t.includes('\\')) {
    return '/makewithmakey/register'
  }
  return t
}

onMounted(async () => {
  const errDesc = route.query.error_description || route.query.error
  if (typeof errDesc === 'string' && errDesc.trim()) {
    errorMsg.value = errDesc
    return
  }

  try {
    const sb = useSprintSupabase()
    const code = typeof route.query.code === 'string' ? route.query.code : ''
    if (code) {
      const { error } = await sb.auth.exchangeCodeForSession(code)
      if (error) {
        errorMsg.value = error.message
        return
      }
    } else {
      await sb.auth.getSession()
    }
    await navigateTo(safeNext(route.query.next), { replace: true })
  } catch (err: unknown) {
    errorMsg.value = err instanceof Error ? err.message : 'Authentication callback failed.'
  }
})
</script>

<template>
  <section class="field field-paper cb-section">
    <div class="wrap cb-card">
      <template v-if="errorMsg">
        <h1 class="display-2">Sign-in could not be completed</h1>
        <p class="copy cb-err" role="alert">{{ errorMsg }}</p>
        <NuxtLink to="/makewithmakey/register" class="key key-red">Back to Register</NuxtLink>
      </template>
      <template v-else>
        <h1 class="display-2">Completing sign-in…</h1>
        <p class="copy">Verifying your Supabase Auth session and redirecting.</p>
      </template>
    </div>
  </section>
</template>

<style scoped>
.cb-section {
  padding: 4rem 0 6rem;
}

.cb-card {
  max-width: 40rem;
  padding: 2rem;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
  display: grid;
  gap: 1rem;
  justify-items: start;
}

.cb-err {
  color: var(--color-red-cta);
}
</style>
