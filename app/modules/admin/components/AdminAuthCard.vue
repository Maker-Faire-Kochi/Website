<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useAdminAuth } from '../composables/useAdminAuth'
import AdminMotion from './AdminMotion.vue'
import AdminOutcome from './AdminOutcome.vue'

/** The lock-screen card shared by /admin/login and /admin/sign-up. */
const props = defineProps<{ title: string, sub: string, issue?: 'locked' | 'unavailable', signedOut?: boolean, loading?: boolean }>()
const { ready, signedIn, isOwner, requested, denied, email, enroll, signOut } = useAdminAuth()
const needsAccess = computed(() => ready.value && signedIn.value && !isOwner.value)
const enrolling = ref(false)
const error = ref('')
const titleElement = ref<HTMLElement | null>(null)
const heading = computed(() => {
  if (props.issue === 'locked') return 'Admin is locked'
  if (props.issue === 'unavailable') return 'Sign-in unavailable'
  if (needsAccess.value) return denied.value ? 'No organizer access' : requested.value ? 'Request pending' : 'Organizer access'
  return props.title
})

function reload() {
  window.location.reload()
}

async function requestAccess() {
  if (enrolling.value) return
  enrolling.value = true
  error.value = ''
  try {
    await enroll()
    if (isOwner.value) await navigateTo('/admin')
    else if (requested.value) {
      await nextTick()
      if (document.activeElement === document.body) titleElement.value?.focus()
    }
  } catch (err) {
    error.value = (err as { data?: { statusMessage?: string } }).data?.statusMessage || 'Could not request organizer access. Try again.'
  } finally {
    enrolling.value = false
  }
}
</script>

<template>
  <AdminMotion class="login-card" motion-key="auth-card" :active="!loading" :aria-busy="loading"
    :aria-labelledby="loading ? undefined : 'admin-auth-title'">
    <header class="auth-head">
      <div class="title-box">
        <h1 :id="loading ? undefined : 'admin-auth-title'" ref="titleElement" tabindex="-1">{{ loading ? title : heading }}</h1>
      </div>
    </header>
    <div class="auth-body">
      <div v-if="loading" class="auth-placeholder">
        <LoadingSkeleton :lines="2" />
        <LoadingSkeleton shape="block" :height="2.75" />
        <LoadingSkeleton shape="block" :height="2.75" />
        <LoadingSkeleton shape="block" :height="2.75" />
      </div>
      <p v-else-if="issue === 'locked'" role="status">Organizer sign-in is disabled on this deployment. Contact the site owner to restore access.</p>
      <template v-else-if="issue === 'unavailable'">
        <p role="alert">The sign-in service couldn’t load. Check your connection and try again.</p>
        <button class="key key-red" type="button" @click="reload">Reload page</button>
      </template>
      <template v-else-if="needsAccess">
        <div class="account-state" role="status">
          <p class="account">{{ email ? `Signed in as ${email}` : 'Signed in with no verified email' }}</p>
          <p v-if="denied">You don’t have organizer access. Contact the site owner if you think this is a mistake.</p>
          <p v-else-if="requested">Your access is waiting for the site owner’s approval. Sign in again after they approve it.</p>
          <p v-else>Request access to use the organizer dashboard. The site owner reviews each request.</p>
        </div>
        <AdminOutcome :message="error" error />
        <button v-if="!requested" type="button" class="key key-red request-key" :disabled="enrolling" :aria-busy="enrolling" @click="requestAccess">
          Request organizer access
        </button>
        <button type="button" class="key" :disabled="enrolling" @click="signOut">Sign out</button>
      </template>
      <template v-else>
        <p>{{ sub }}</p>
        <p v-if="signedOut" class="admin-state" role="status">You’re signed out. Sign in to continue.</p>
        <slot />
      </template>
    </div>
  </AdminMotion>
</template>

<style scoped>
.login-card {
  max-width: 30rem;
  margin: clamp(0.5rem, 4vw, 3rem) auto;
  background: var(--pn-enamel);
  border: 0.0625rem solid var(--pn-ink);
  overflow-wrap: anywhere;
}
.auth-head, .auth-body { padding: clamp(1rem, 4vw, 1.75rem); }
.auth-head {
  background: var(--field-yellow);
  border-bottom: 0.125rem solid var(--pn-ink);
}
.title-box { container-type: inline-size; }
h1 {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: min(2.5rem, 9.25cqi);
  line-height: var(--lh-display);
  text-wrap: balance;
  text-transform: uppercase;
  color: var(--field-blue);
}
.auth-body, .account-state { display: grid; min-width: 0; gap: 0.75rem; }
.auth-placeholder { display: grid; align-content: start; gap: 0.75rem; min-block-size: 21.75rem; }
.auth-body > p, .account-state p { line-height: 1.5; }
.account { font-weight: 650; }
.auth-body :deep(.cl-rootBox), .auth-body :deep(.cl-cardBox) { min-width: 0; max-width: 100%; }
.auth-body :deep(.cl-footerActionLink) {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
}
</style>
