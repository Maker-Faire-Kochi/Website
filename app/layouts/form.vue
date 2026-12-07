<script setup lang="ts">
import { PASSPORT_LINK, REGISTER_LINK, provideMwmAccount } from '~/modules/mwm/composables/useMwmAccount'
import { isMwmPath } from '~/utils/mwmPath'

const route = useRoute()
const mwm = isMwmPath(route.path) ? provideMwmAccount() : null
const firstName = computed(() => {
  const user = mwm?.account.value
  return (user?.participant?.name || user?.name)?.trim().split(/\s+/)[0] || 'Signed in'
})

useHead({
  meta: [{ name: 'theme-color', content: '#F6F6F3' }],
})

const SHEETS: [string, string][] = [
  ['/volunteer', 'Media volunteer'],
  ['/media-pack', 'Media pack'],
  ['/makewithmakey', 'Make with Makey'],
]
const sheet = computed(() => SHEETS.find(([p]) => route.path.startsWith(p))?.[1] ?? 'Interest form')
</script>

<template>
  <div class="form-layout maker-app" :class="{ 'has-mwm-account': mwm?.enabled.value }">
    <NuxtRouteAnnouncer />
    <BitsClickSpark selector=".key, .spark" />
    <a href="#form-main" class="skip-link">Skip to form</a>
    <SheetBar
      :sheet="sheet"
      :links="[
        { href: '/', label: 'Home' },
        { href: '/interestform', label: 'Interest' },
        { href: '/volunteer', label: 'Volunteer' },
      ]"
    >
      <template v-if="mwm?.enabled.value" #account>
        <nav class="account-strip" aria-label="Make with Makey account">
          <template v-if="mwm.account.value">
            <span class="account-name">{{ firstName }}</span>
            <span class="account-greeting-divider" aria-hidden="true">·</span>
            <NuxtLink :to="PASSPORT_LINK">Passport</NuxtLink>
            <span class="account-action-divider" aria-hidden="true">·</span>
            <button type="button" :disabled="mwm.authBusy.value" @click="mwm.signOut">Sign out</button>
          </template>
          <NuxtLink v-else :to="REGISTER_LINK" @click="mwm.signIn">Sign in</NuxtLink>
        </nav>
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
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.35rem;
  min-width: 0;
  font-size: 0.8125rem;
  white-space: nowrap;
}

.account-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-strip :is(a, button) {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0;
  border: 0;
  color: var(--pn-ink);
  background: transparent;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}

.has-mwm-account { --sheet-bar-h: 4rem; }

@media (max-width: 68rem) {
  .has-mwm-account { --sheet-bar-h: 6.75rem; }
}

@media (max-width: 640px), (max-height: 520px) and (pointer: coarse) {
  .has-mwm-account { --sheet-bar-h: 3.5rem; }
  .account-name { max-width: 8ch; }
  .account-action-divider { display: none; }
  .account-strip :is(a, button) {
    justify-content: center;
    min-width: max(44px, 2.75rem);
    min-height: max(44px, 2.75rem);
    padding-inline: 0.25rem;
  }
}

@media (max-width: 640px) and (max-width: 26rem) {
  .account-strip :is(.account-name, .account-greeting-divider) { display: none; }
}

#form-main:focus {
  outline: none;
}
</style>
