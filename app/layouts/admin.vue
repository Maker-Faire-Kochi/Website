<script setup lang="ts">
import { computed } from 'vue'
import { useAdminAuth } from '~/modules/admin/composables/useAdminAuth'
import { adminRouteAccessKey } from '~/modules/admin/composables/useAdminPage'
import AdminAuthCard from '~/modules/admin/components/AdminAuthCard.vue'

useHead({
  meta: [{ name: 'robots', content: 'noindex' }],
})

const auth = useAdminAuth()
const { signedIn, signOut } = auth
const route = useRoute()
const nuxtApp = useNuxtApp()
const checkedPath = ref('')
const checkError = ref(false)
const access = computed(() => checkedPath.value === route.path && !checkError.value)
const checking = computed(() => !access.value && !checkError.value)
provide(adminRouteAccessKey, access)
const title = computed(() => String(route.meta.adminTitle ?? 'Control room'))
const guest = computed(() => route.meta.adminAccess === 'guest')
let checkVersion = 0

function sessionRedirect(fullPath: string, next: unknown) {
  if (guest.value) {
    if (!auth.isOwner.value) return
    return typeof next === 'string' && next.startsWith('/admin') && !next.startsWith('/admin/login') ? next : '/admin'
  }
  if (!auth.configured.value) return { path: '/admin/login', query: { reason: 'config' } }
  if (!auth.signedIn.value) return { path: '/admin/login', query: { next: fullPath } }
  if (!auth.isOwner.value) return { path: '/admin/login', query: { reason: 'pending' } }
}

// The Clerk check starts after the shell mounts so it cannot hold up the first paint.
async function checkSession() {
  const check = ++checkVersion
  const { path, fullPath, query } = route
  const current = () => check === checkVersion && path === route.path
  checkError.value = false
  try {
    await nuxtApp.runWithContext(auth.refresh)
    if (!current()) return
    const redirect = sessionRedirect(fullPath, query.next)
    if (redirect) await nuxtApp.runWithContext(() => navigateTo(redirect, { replace: true }))
    else checkedPath.value = path
  } catch {
    if (current()) checkError.value = true
  }
}

onMounted(checkSession)
watch(() => route.path, () => {
  checkedPath.value = ''
  void checkSession()
})
onBeforeUnmount(() => { checkVersion++ })
const links = computed(() => [
  { href: '/admin', label: 'Interest' },
  { href: '/admin/makewithmakey', label: 'Make with Makey' },
  { href: '/admin/challenges', label: 'Challenges' },
  { href: '/admin/events', label: 'Events' },
  { href: '/admin/organizers', label: 'Organizers' },
  { href: '/interestform', label: 'Form' },
  ...(!signedIn.value ? [{ href: '/admin/login', label: 'Login' }] : []),
])
</script>

<template>
  <div class="admin-layout maker-app" data-clarity-mask="true">
    <NuxtRouteAnnouncer />
    <BitsClickSpark selector=".key, .a-tab, .spark" />
    <SheetBar
      sheet="Control room"
      :links="links"
      wrap-nav
      :action-label="signedIn ? 'Sign out' : undefined"
      @action="signOut"
    />
    <main class="admin-main">
      <p class="visually-hidden" role="status">{{ checking && guest ? 'Loading admin session…' : '' }}</p>
      <div class="admin-load-stack" :aria-busy="checking">
        <Transition name="admin-load">
          <div v-if="checking && guest" key="session" class="admin-route-view" inert>
            <AdminAuthCard :title="title" sub="" loading />
          </div>
          <div v-else-if="checkError" key="error" class="admin-page admin-route-view">
            <header class="admin-mast"><h1 class="display">{{ title }}</h1></header>
            <div class="admin-state" data-tone="attention">
              <p role="alert">Could not check your admin session.</p>
              <button class="key key-red" type="button" @click="checkSession">Retry session check</button>
            </div>
          </div>
          <div v-else key="authorized" class="admin-route-view"><slot /></div>
        </Transition>
      </div>
    </main>
  </div>
</template>

<style scoped>
.admin-layout {
  min-height: 100svh;
  color: var(--pn-ink);
  background: var(--pn-enamel);
  font-family: var(--font-readout);
}
.admin-main { padding: clamp(1rem, 3vw, 2.5rem) clamp(0.875rem, 3vw, 2.5rem) 4rem; }
.admin-layout :deep(.sheet-brand) { display: flex; align-items: center; min-height: 2.75rem; }
.admin-layout :deep(.sheet-link) { min-height: 2.75rem; }
.admin-layout :deep(.sheet-link.router-link-exact-active::after) { background: var(--field-blue); }
@media (max-width: 64rem) {
  .admin-layout :deep(.sheet-bar.wrap-nav) {
    position: static;
    grid-template-columns: minmax(0, 1fr);
    height: auto;
    padding-block: 0.375rem 0.25rem;
    row-gap: 0;
  }
  .admin-layout :deep(.sheet-brand) { justify-self: start; }
  .admin-layout :deep(.sheet-name) { display: none; }
  .admin-layout :deep(.sheet-nav) { justify-self: stretch; flex-wrap: wrap; }
}
/* Phones: one swipeable row instead of two wrapped rows of nav. */
@media (max-width: 40rem) and (pointer: coarse) {
  .admin-layout :deep(.sheet-nav) {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    scroll-snap-type: x proximity;
    mask-image: linear-gradient(to right, #000 calc(100% - 1.5rem), transparent);
  }
  .admin-layout :deep(.sheet-link) { flex: none; scroll-snap-align: start; }
}
</style>

<style>
.admin-main {
  --admin-rule: color-mix(in srgb, var(--pn-ink) 24%, transparent);
  --admin-lavender: color-mix(in srgb, var(--field-blue) 8%, var(--pn-enamel));
  --admin-rest: color-mix(in srgb, var(--pn-ink) 7%, var(--pn-enamel));
}
.admin-main .admin-load-stack { position: relative; min-width: 0; }
.admin-main .admin-load-leave-active { position: absolute; inset: 0; pointer-events: none; }
.admin-main .admin-count-placeholder { display: flex; align-items: center; gap: 0.625rem; min-height: 1.5em; }
.admin-main .admin-table-placeholder td { height: var(--admin-placeholder-row, 3.875rem); }
.admin-main .admin-page {
  max-width: 82.5rem;
  margin-inline: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.25rem;
  overflow-wrap: anywhere;
}
.admin-main .admin-mast {
  --admin-loading-ground: var(--field-yellow);
  display: grid;
  gap: 1rem;
  padding: clamp(1rem, 3vw, 2rem);
  border: 0.0625rem solid var(--pn-ink);
  border-bottom-width: 0.125rem;
  background: var(--field-yellow);
  container-type: inline-size;
}
.admin-main .admin-mast .display { color: var(--field-blue); font-size: min(3.75rem, 8.5cqi); text-wrap: wrap; }
.admin-main .admin-mast p { margin-top: 0.5rem; line-height: 1.5; }
.admin-main .admin-mast-counts { margin-top: 0.5rem; line-height: 1.5; }
.admin-main .admin-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.admin-main .key {
  min-width: 2.75rem;
  min-height: 2.75rem;
  max-width: 100%;
  padding: 0.55rem 0.85rem;
  font-size: 0.8125rem;
  line-height: 1.25;
  text-align: center;
}
.admin-main :disabled { opacity: 0.65; cursor: default; }
.admin-main :focus-visible {
  outline: 0.125rem solid var(--field-blue);
  outline-offset: 0.125rem;
}
html:not([data-motion='running']) .admin-layout .key,
html:not([data-motion='running']) .admin-layout .sheet-link::after { transition: none; }
html:not([data-motion='running']) .admin-layout .key:is(:active, .is-down) { transform: none; }
html:is([data-motion='paused'], [data-motion='reduced']):has(.admin-layout) { scroll-behavior: auto; }
html:is([data-motion='paused'], [data-motion='reduced']) .admin-main .admin-chip-leave-active { display: none; }
@media (prefers-reduced-motion: reduce) {
  .admin-main .key:is(:active, .is-down) { transform: none; }
  .admin-main .admin-chip-leave-active { display: none; }
}
.admin-main .admin-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
  gap: 0.75rem;
  align-items: end;
  padding: 0.875rem;
  background: var(--admin-rest);
  border: 0.0625rem solid var(--admin-rule);
}
.admin-main .admin-field {
  display: grid;
  gap: 0.375rem;
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 600;
}
.admin-main .admin-input {
  width: 100%;
  min-width: 0;
  min-height: 2.75rem;
  padding: 0.45rem 0.625rem;
  border: 0.0625rem solid var(--pn-ink);
  border-radius: 0;
  background: var(--pn-enamel);
  color: var(--pn-ink);
  font: 400 max(16px, 1rem) / 1.35 var(--font-readout);
}
.admin-main .admin-state {
  display: grid;
  gap: 0.625rem;
  justify-items: start;
  padding: 1rem;
  border: 0.0625rem solid var(--admin-rule);
  border-inline-start: 0.25rem solid var(--field-blue);
  background: var(--pn-enamel);
  line-height: 1.5;
}
.admin-main .admin-state[data-tone="attention"] { border-inline-start-color: var(--pn-ink); background: var(--field-yellow); }
.admin-main .admin-count { font-size: 0.875rem; color: var(--pn-label); }
.admin-main .admin-table-wrap {
  min-width: 0;
  block-size: min(65svh, 36rem);
  overflow: auto;
  border: 0.0625rem solid var(--pn-ink);
  scroll-padding-block-start: 3.25rem;
}
.admin-main .admin-table-empty { min-block-size: min(65svh, 36rem); align-content: start; }
.admin-main .admin-table-wrap[aria-busy='true'] { overflow: hidden; }
.admin-main .admin-table {
  position: relative;
  width: 100%;
  min-width: var(--admin-table-min, 46rem);
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.875rem;
}
.admin-main .admin-table-load-leave-active {
  position: absolute;
  display: table;
  inline-size: 100%;
  inset-inline: 0;
  table-layout: fixed;
  pointer-events: none;
}
.admin-main .admin-table :is(th, td) {
  padding: 0.55rem 0.75rem;
  border-bottom: 0.0625rem solid var(--admin-rule);
  text-align: start;
  vertical-align: middle;
}
.admin-main .admin-table thead th {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  border-bottom-color: var(--pn-ink);
  background: var(--admin-rest);
  font-size: 0.8125rem;
  font-weight: 650;
}
.admin-main .admin-table tbody tr:last-child > :is(th, td) { border-bottom: 0; }
.admin-main .admin-table tbody tr:nth-child(even) { background: color-mix(in srgb, var(--on-blue) 48%, var(--pn-enamel)); }
.admin-main .admin-table tbody tr:focus-within { background: var(--admin-lavender); }
@media (hover: hover) {
  .admin-main .admin-table tbody tr:hover { background: var(--admin-lavender); }
}
.admin-main .admin-table a,
.admin-main .admin-text-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  min-width: 2.75rem;
  max-width: 100%;
  color: var(--field-blue);
  text-underline-offset: 0.15em;
  overflow-wrap: anywhere;
}
.admin-main .admin-table-hint { display: none; }
@media (max-width: 56rem) {
  .admin-main .admin-table-hint { display: block; }
}
.admin-main .admin-chip {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  border: 0.0625rem solid currentColor;
  background: var(--admin-rest);
  color: var(--pn-ink);
  font-size: 0.8125rem;
  font-weight: 650;
  line-height: 1.3;
}
.admin-main .admin-chip[data-tone="waiting"] { background: var(--field-yellow); }
.admin-main .admin-chip[data-tone="positive"] { background: var(--admin-lavender); color: var(--field-blue); }
.admin-main .admin-chip[data-tone="closed"] { background: var(--pn-ink); color: var(--on-blue); }

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .admin-main :is(.admin-load-enter-active, .admin-load-leave-active) {
    transition: opacity 200ms ease-out;
  }
  html[data-motion='running'] .admin-main :is(.admin-load-enter-from, .admin-load-leave-to) { opacity: 0; }
  html[data-motion='running'] .admin-main .admin-table-load-leave-active { transition: opacity 200ms ease-out; }
  html[data-motion='running'] .admin-main .admin-table-load-leave-to { opacity: 0; }
  html[data-motion='running'] .admin-main tr[data-admin-intro]:not(:focus-within) {
    animation: admin-fade-in 230ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .admin-main .admin-outcome {
    animation: admin-outcome-in 240ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .admin-main .admin-chip-enter-active,
  html[data-motion='running'] .admin-main .admin-chip-leave-active {
    transition: opacity 180ms var(--ease-out, ease-out);
  }
  html[data-motion='running'] .admin-main .admin-chip-enter-from,
  html[data-motion='running'] .admin-main .admin-chip-leave-to { opacity: 0; }
  html[data-motion='running'] .admin-main .admin-chip-leave-active { pointer-events: none; }
  html[data-motion='running'] .admin-main .login-card[data-admin-intro] .title-box:not(:focus-within) {
    animation: admin-outcome-in 270ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .admin-main .drawer.admin-dialog-entering[open] {
    animation: admin-drawer-in 340ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .admin-main .admin-confirm.admin-dialog-entering[open] {
    animation: admin-confirm-in 240ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .admin-main .admin-dialog-entering[open]::backdrop {
    animation: admin-fade-in 240ms var(--ease-out, ease-out) backwards;
  }
}
html:not([data-motion='running']) .admin-main :is(.admin-load-leave-active, .admin-table-load-leave-active) { display: none; }
@media (prefers-reduced-motion: reduce) {
  .admin-main :is(.admin-load-leave-active, .admin-table-load-leave-active) { display: none; }
}
@keyframes admin-fade-in { from { opacity: 0; } }
@keyframes admin-outcome-in { from { opacity: 0; transform: translateY(0.4rem); } }
@keyframes admin-drawer-in { from { transform: translateX(min(100%, 8rem)); opacity: 0; } }
@keyframes admin-confirm-in { from { transform: scale(0.96); opacity: 0; } }
@keyframes admin-line-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }

/* Shared admin panel: a ruled drawing cell with a figure number. */
.a-panel {
  min-width: 0;
  padding: 1.1rem 1.25rem 1.35rem;
  background: var(--pn-enamel);
  border: 1px solid var(--pn-ink);
  box-shadow: 0 1px 2px rgba(34, 34, 34, 0.06), 0 10px 28px rgba(34, 34, 34, 0.08);
  container-type: inline-size;
}
.a-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.75rem;
  margin: 0 0 1.1rem;
  padding-bottom: 0.6rem;
  border-bottom: 1px solid rgba(34, 34, 34, 0.15);
}
.a-fig {
  flex-shrink: 0;
  font-family: var(--font-readout);
  font-size: 0.66rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--field-blue);
}
.a-title {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: min(1.15rem, 7cqi);
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--pn-ink);
}
.a-meta {
  margin-left: auto;
  font-family: var(--font-readout);
  font-size: 0.7rem;
  color: var(--pn-label);
  overflow-wrap: anywhere;
}
.a-empty {
  margin: 0;
  font-family: var(--font-readout);
  font-size: 0.8rem;
  color: var(--pn-label);
}
</style>
