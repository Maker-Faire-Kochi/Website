<script setup lang="ts">
import { computed, ref } from 'vue'
import { Lock } from '@lucide/vue'
import { useAdminAuth } from '../composables/useAdminAuth'

/** The lock-screen card shared by /admin/login and /admin/sign-up. */
const props = defineProps<{ title: string, sub: string, message?: string }>()
const { ready, signedIn, isOwner, requested, email, enroll, signOut } = useAdminAuth()
const needsAccess = computed(() => ready.value && signedIn.value && !isOwner.value)
const enrolling = ref(false)
const error = ref('')
const message = computed(() => {
  if (props.message || !needsAccess.value) return props.message
  const account = `Signed in as ${email.value || 'an account with no verified email'}.`
  return requested.value ? `${account} An organizer has to approve your access.` : account
})

async function requestAccess() {
  enrolling.value = true
  error.value = ''
  try {
    await enroll()
    if (isOwner.value) await navigateTo('/admin')
  } catch (err) {
    error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage || 'Could not request organizer access. Try again.'
  } finally {
    enrolling.value = false
  }
}
</script>

<template>
  <div class="login-card">
    <div class="lock-badge">
      <Lock :size="14" :stroke-width="2.5" aria-hidden="true" />
      Locked
    </div>
    <h1>{{ title }}</h1>
    <p class="sub">{{ sub }}</p>
    <div v-if="message" class="lock-banner" role="alert">{{ message }}</div>
    <template v-if="needsAccess">
      <div v-if="error" class="lock-banner" role="alert">{{ error }}</div>
      <button v-if="!requested" type="button" class="key key-red btn" :disabled="enrolling" @click="requestAccess">
        {{ enrolling ? 'Requesting…' : 'Request organizer access' }}
      </button>
      <button type="button" class="key key-red btn" :disabled="enrolling" @click="signOut">Sign out</button>
    </template>
    <slot v-else />
  </div>
</template>

<style scoped>
.login-card {
  position: relative;
  max-width: 26rem;
  margin: 4rem auto;
  padding: 2rem 1.75rem 1.5rem;
  background: var(--pn-enamel);
  border: 1px solid var(--pn-ink);
  box-shadow: 0 1px 2px rgba(34, 34, 34, 0.06), 0 10px 28px rgba(34, 34, 34, 0.08);
  font-family: var(--font-readout);
}
.login-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 4px;
  background: linear-gradient(90deg, var(--color-red-cta) 0 33%, var(--color-cyan) 33% 66%, var(--pn-ink) 66%);
}
.lock-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.55rem;
  margin-bottom: 1rem;
  font-size: 0.66rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff;
  background: var(--pn-ink);
}
h1 {
  margin: 0 0 0.6rem;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: 2.4rem;
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--pn-ink);
}
.sub {
  margin: 0 0 1.5rem;
  font-size: 0.82rem;
  line-height: 1.5;
  color: var(--pn-label);
}
.lock-banner {
  margin-bottom: 1.25rem;
  padding: 0.75rem 0.85rem;
  border: 1px solid var(--color-red-cta);
  box-shadow: inset 3px 0 0 var(--color-red-cta);
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--color-red-cta);
  overflow-wrap: anywhere;
}
.btn { width: 100%; margin-top: 0.25rem; }
</style>
