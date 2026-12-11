<script setup lang="ts">
import { PASSPORT_LINK, REGISTER_LINK, provideMwmAccount } from '~/modules/mwm/composables/useMwmAccount'
import { isMwmPath } from '~/utils/mwmPath'

const route = useRoute()
const mwm = isMwmPath(route.path) ? provideMwmAccount() : null
const accountChecked = ref(false)
const onSprintLanding = computed(() => /^\/makewithmakey\/?$/.test(route.path))
const showAccountSkeleton = computed(() => !onSprintLanding.value && !accountChecked.value)
// Register and submit ARE the sign-in: a second Sign in in the header only repeats it.
const onSignInPage = computed(() => /^\/makewithmakey\/(register|submit)\/?$/.test(route.path))
if (mwm) {
  watch(mwm.busy, (busy) => {
    if (!busy) accountChecked.value = true
  })
}
const firstName = computed(() => {
  const user = mwm?.account.value
  return (user?.participant?.name || user?.name)?.trim().split(/\s+/)[0] || 'Signed in'
})

function openSignIn(event: MouseEvent) {
  if (mwm?.authBusy.value) {
    event.preventDefault()
    return
  }
  if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) void mwm?.signIn()
}

useHead({
  meta: [{ name: 'theme-color', content: '#F6F6F3' }],
})

const SHEETS: [string, string][] = [
  ['/volunteer', 'Media volunteer'],
  ['/media-pack', 'Media pack'],
  ['/makewithmakey', 'Make with Makey'],
]
const sheet = computed(() => SHEETS.find(([p]) => route.path.startsWith(p))?.[1] ?? 'Interest form')

/* Make with Makey pages also get the sprint's community links: Events and the Community map. */
const sheetLinks = computed(() => [
  { href: '/', label: 'Home' },
  ...(route.path.startsWith('/makewithmakey')
    ? [{ href: '/makewithmakey/events', label: 'Events' }, { href: '/makewithmakey/events/map', label: 'Map' }]
    : []),
  { href: '/interestform', label: 'Interest', wide: route.path.startsWith('/makewithmakey') },
  { href: '/volunteer', label: 'Volunteer', wide: route.path.startsWith('/makewithmakey') },
])
</script>

<template>
  <div class="form-layout maker-app" :class="{ 'has-mwm-account': mwm?.enabled.value }">
    <NuxtRouteAnnouncer />
    <BitsClickSpark selector=".key, .spark" />
    <a href="#form-main" class="skip-link">Skip to form</a>
    <SheetBar
      :sheet="sheet"
      :links="sheetLinks"
    >
      <template v-if="mwm?.enabled.value" #account>
        <div class="account-strip">
          <p class="visually-hidden" role="status">{{ showAccountSkeleton ? 'Loading your account…' : '' }}</p>
          <nav class="account-links" aria-label="Make with Makey account" :aria-busy="showAccountSkeleton">
            <LoadingSkeleton v-if="showAccountSkeleton" :width="7" :height="0.875" />
            <template v-else-if="mwm.account.value">
              <span class="account-name">{{ firstName }}</span>
              <span class="account-greeting-divider" aria-hidden="true">·</span>
              <NuxtLink :to="PASSPORT_LINK">Passport</NuxtLink>
              <span class="account-action-divider" aria-hidden="true">·</span>
              <button type="button" class="request-key" :aria-busy="mwm.authBusy.value" :disabled="mwm.authBusy.value"
                @click="mwm.signOut">Sign out</button>
            </template>
            <NuxtLink v-else-if="!onSignInPage" :to="REGISTER_LINK" class="request-key" :aria-busy="mwm.authBusy.value"
              :aria-disabled="mwm.authBusy.value || undefined" @click.capture="openSignIn">Sign in</NuxtLink>
          </nav>
        </div>
      </template>
    </SheetBar>
    <main id="form-main" tabindex="-1">
      <slot />
    </main>
  </div>
</template>

<style src="~/modules/mwm/components/mwm-form.css"></style>
<style scoped>
.form-layout {
  min-height: 100svh;
  color: var(--pn-ink);
}

.account-strip {
  min-width: 0;
}

.account-links {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.35rem;
  min-width: 0;
  min-height: max(44px, 2.75rem);
  font-size: 0.8125rem;
  white-space: nowrap;
}

.account-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-links :is(a, button) {
  display: inline-flex;
  align-items: center;
  min-width: max(44px, 2.75rem);
  min-height: max(44px, 2.75rem);
  padding: 0;
  border: 0;
  color: var(--pn-ink);
  background: transparent;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}

.account-links .request-key[aria-busy='true'] { cursor: wait; }

.has-mwm-account { --sheet-bar-h: 4rem; }

@media (max-width: 68rem) {
  .has-mwm-account { --sheet-bar-h: 6.75rem; }
}

@media (max-width: 640px), (max-height: 520px) and (pointer: coarse) {
  .has-mwm-account { --sheet-bar-h: 3.5rem; }
  .account-strip { inline-size: min(14rem, 58vw); }
  .account-links { flex-wrap: wrap; }
  .account-name { max-width: 8ch; }
  .account-action-divider { display: none; }
  .account-links :is(a, button) {
    justify-content: center;
    padding-inline: 0.25rem;
  }
}

@media (max-width: 640px) and (max-width: 26rem) {
  .account-strip { inline-size: min(10rem, 58vw); }
  .account-strip :is(.account-name, .account-greeting-divider) { display: none; }
}

#form-main:focus {
  outline: none;
}
</style>
