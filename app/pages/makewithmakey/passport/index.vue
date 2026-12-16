<script setup lang="ts">
import { BUILDATHON } from '~~/shared/mwm/types'
import MakerPassportBook from '~/modules/mwm/components/MakerPassportBook.vue'
import MwmPhotoUpload from '~/modules/mwm/components/MwmPhotoUpload.vue'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import PassportDownload from '~/modules/mwm/components/PassportDownload.vue'
import PassportShareCard from '~/modules/mwm/components/PassportShareCard.vue'
import { errorList } from '~/modules/mwm/composables/errors'
import { PASSPORT_LINK, REGISTER_LINK, useMwmAccount } from '~/modules/mwm/composables/useMwmAccount'

definePageMeta({ layout: 'form' })
useSeoMeta({ title: 'Your maker passport · Make with Makey', robots: 'noindex' })
if (import.meta.server) useResponseHeader('Cache-Control').value = 'private, no-store'

const { account, signedOut, enabled, busy, errors, refresh } = useMwmAccount()
// Signed out: the sign-in page. An answer from an earlier sprint page may be stale (signed in in another
// tab since), so it is checked again before it sends anyone away.
const toSignIn = () => navigateTo(REGISTER_LINK, { replace: true })
if (import.meta.client) {
  watch(signedOut, (out) => { if (out) void toSignIn() })
  onMounted(async () => { if (signedOut.value && await refresh() && signedOut.value) void toSignIn() })
}
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const loadingBook = computed(() => !mounted.value || (busy.value && !account.value?.registered))
const participant = computed(() => account.value?.participant)
const book = computed(() => {
  const passport = account.value?.passport
  if (!passport) return {}
  const { name, handle, passport_number, stamps, stickerWeeks, milestone, finisher, helloMaker, states, disqualified } = passport
  const maker = participant.value
  return {
    name, handle, passportNumber: passport_number, stamps, stickerWeeks, milestone, finisher, helloMaker, states, disqualified,
    // The identity page's owner-only fields (the public passport shows city and district only).
    location: maker?.district, designation: designation.value, issued: maker?.created_at,
    place: maker ? BUILDATHON.find(o => o.value === maker.buildathon)?.label.replace(' only', '') : undefined,
  }
})
const listing = ref(false)
const mapCount = ref(false)
const feature = ref(false)
const consentAction = ref<'save' | 'refresh' | ''>('')
const savingConsent = computed(() => !!consentAction.value)
const consentErrors = ref<string[]>([])
const consentSaved = ref(false)
const consentNeedsRefresh = ref(false)
watch(participant, (maker) => {
  listing.value = maker?.under18 === 0 && maker.public_listing_consent === 1
  mapCount.value = maker?.map_count_consent === 1
  feature.value = maker?.feature_consent === 1
}, { immediate: true })

async function refreshConsent() {
  consentSaved.value = await refresh()
  consentNeedsRefresh.value = !consentSaved.value
  consentErrors.value = consentSaved.value ? []
    : ['Your choices were saved, but we could not refresh your passport.']
}

async function retryConsentRefresh() {
  if (savingConsent.value) return
  consentAction.value = 'refresh'
  try {
    await refreshConsent()
  } finally {
    consentAction.value = ''
  }
}

async function saveConsent() {
  if (savingConsent.value || !participant.value) return
  consentAction.value = 'save'
  consentSaved.value = false
  consentNeedsRefresh.value = false
  consentErrors.value = []
  try {
    await $fetch('/api/mwm/consent', { method: 'POST', body: {
      public_listing_consent: listing.value, map_count_consent: mapCount.value, feature_consent: feature.value,
    } })
    await refreshConsent()
  } catch (error) {
    consentErrors.value = errorList(error, 'Could not save your consent settings. Try again.')
  } finally {
    consentAction.value = ''
  }
}

// The photo is private: only this owner-only page (and organizers) ever pass it to the book.
const photoSection = ref<{ $el: HTMLElement } | null>(null)
function openPhoto() {
  const el = photoSection.value?.$el
  if (!el) return
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  el.querySelector<HTMLInputElement>('input[type=file]')?.focus({ preventScroll: true })
}
onMounted(() => {
  if (location.hash !== '#photo') return
  const stop = watch(() => account.value?.registered, (registered) => {
    if (!registered) return
    void nextTick(() => { openPhoto(); stop() })
  }, { immediate: true })
})

const designation = computed(() => {
  const maker = participant.value
  if (!maker) return null
  if (maker.designation === 'other') return maker.designation_other || null
  return maker.designation.charAt(0).toUpperCase() + maker.designation.slice(1)
})
const stampedWeeks = computed(() => account.value?.passport?.stamps.map(({ week }) => week) ?? [])
</script>

<template>
  <div class="mwm-sheet mwm-private-passport">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Your maker passport</h1></div>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Your passport details">
      <div class="wrap">
        <div v-if="loadingBook || account?.registered" class="passport-layout">
          <MakerPassportBook v-bind="book" :loading="loadingBook" :photo-url="account?.photoUrl ?? null"
            :photo-editable="!!account?.registered" track-new @add-photo="openPhoto" />
          <div v-if="account?.registered" class="passport-tools passport-tools-ready">
            <MwmPhotoUpload id="photo" ref="photoSection" class="mwm-anchor"
              :title="account.hasPhoto ? 'Passport photo' : 'Add your passport photo'" />
            <section class="settings">
              <h2 class="display-2">Sharing settings</h2>
              <p v-if="account.disqualified" class="listing-status">Public listing is unavailable while your account is disqualified.</p>
              <p v-else-if="account.participant.under18 === 1" class="listing-status" id="listing-note">Public listing is unavailable to under-18s.</p>
              <NuxtLink v-else-if="account.participant.public_listing_consent === 1" class="public-link"
                :to="`${PASSPORT_LINK}/${encodeURIComponent(account.participant.handle)}`">View your public passport</NuxtLink>
              <p v-else class="listing-status">Your passport is private.</p>
              <form class="consent" @change="consentSaved = false; consentNeedsRefresh = false; consentErrors = []" @submit.prevent="saveConsent">
                <fieldset>
                  <legend>Passport and district map</legend>
                  <label class="consent-choice">
                    <input v-model="listing" type="checkbox" :disabled="savingConsent || account.participant.under18 === 1"
                      :aria-describedby="!account.disqualified && account.participant.under18 === 1 ? 'listing-note' : undefined" />
                    <span><strong>List my passport publicly</strong><small>Show my passport and eligible builds, and include me in the district map count.</small></span>
                  </label>
                  <label class="consent-choice">
                    <input v-model="mapCount" type="checkbox" :disabled="savingConsent" />
                    <span><strong>Count me on the district map</strong><small>Include me in the anonymous district total even if my passport is private.</small></span>
                  </label>
                </fieldset>
                <fieldset>
                  <legend>Maker Faire Kochi</legend>
                  <label class="consent-choice">
                    <input v-model="feature" type="checkbox" :disabled="savingConsent" />
                    <span><strong>Let Maker Faire Kochi feature me</strong><small>Allow the Faire to feature my sprint participation.</small></span>
                  </label>
                </fieldset>
                <button class="key key-red request-key" type="submit" :disabled="savingConsent" :aria-busy="consentAction === 'save'">
                  Save consent settings
                </button>
                <button v-if="consentNeedsRefresh" class="key request-key" type="button" :disabled="savingConsent"
                  :aria-busy="consentAction === 'refresh'" @click="retryConsentRefresh">Retry passport refresh</button>
                <p role="status" class="consent-status">
                  <span v-if="savingConsent">{{ consentAction === 'refresh' ? 'Loading your updated passport…' : 'Saving your choices…' }}</span>
                  <span v-else-if="consentSaved" class="consent-outcome">Consent settings saved.</span>
                </p>
                <p v-if="consentErrors.length" role="alert" class="consent-feedback">{{ consentErrors.join(' ') }}</p>
              </form>
            </section>
            <PassportDownload v-if="!account.disqualified" :name="account.participant.name" :handle="account.participant.handle"
              :passport-number="account.participant.passport_number" :issued="account.participant.created_at"
              :designation="designation" :district="account.participant.district" :stamps="account.passport.stamps"
              :milestone="account.passport.milestone" :finisher="account.passport.finisher"
              :has-photo="account.hasPhoto" :photo-version="account.participant.photo_updated_at" />
            <PassportShareCard v-if="!account.disqualified" :name="account.participant.name" :handle="account.participant.handle"
              :passport-number="account.participant.passport_number" :stamped-weeks="stampedWeeks"
              :sticker-weeks="account.passport.stickerWeeks" :milestone="account.passport.milestone" />
          </div>
        </div>
        <div v-else class="passport-state">
          <div v-if="errors.length" role="alert">
            <h2 class="display-2">Passport unavailable</h2>
            <p v-for="error in errors" :key="error">{{ error }}</p>
            <button class="key key-red" type="button" @click="refresh">Retry account check</button>
          </div>
          <div v-else-if="!enabled">
            <h2 class="display-2">Registration opens soon</h2>
            <p>You’ll get a maker passport when you register for Make with Makey.</p>
          </div>
          <div v-else>
            <h2 class="display-2">{{ account ? 'Get your maker passport' : 'Open your passport' }}</h2>
            <p>{{ account
              ? 'Register for the sprint to get your maker passport.'
              : 'Sign in with the account you used to register to see your stamps, rewards and sharing choices.' }}</p>
            <NuxtLink :to="REGISTER_LINK" class="key key-red">{{ account ? 'Register for the sprint' : 'Sign in to open your passport' }}</NuxtLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.mwm-sheet .wrap { max-width: 72rem; }
.mwm-sheet .sheet-title { padding-block: clamp(1.25rem, 3vw, 2.5rem); }
.mwm-sheet .hbox > .display { font-size: min(4rem, 9cqi); }
.passport-state, .settings { container-type: inline-size; }
.passport-state {
  width: min(100%, 40rem);
  padding: clamp(1rem, 3vw, 2rem);
  border-top: 0.1875rem solid var(--field-blue);
  background: var(--color-white);
}
.passport-state p { margin-top: 0.625rem; }
.passport-state .key { margin-top: 1rem; }
.passport-state .display-2, .settings .display-2 {
  font-size: min(1.625rem, 8cqi);
  color: var(--field-blue);
}
.passport-layout, .passport-tools { display: grid; align-items: start; gap: 1.75rem; min-width: 0; }
.passport-layout { gap: clamp(1.75rem, 3vw, 3rem); }
.settings { border-top: 0.125rem solid var(--field-blue); padding-top: 1rem; overflow-wrap: anywhere; }
.listing-status { margin-top: 0.5rem; color: var(--pn-label); }
.public-link {
  display: inline-flex;
  align-items: center;
  min-height: max(44px, 2.75rem);
  color: var(--field-blue);
  text-decoration: underline;
  text-underline-offset: 0.18em;
}
.consent { display: grid; justify-items: start; gap: 1rem; margin-top: 1rem; }
.consent fieldset { display: grid; gap: 0.375rem; min-width: 0; width: 100%; border: 0; }
.consent legend { margin-bottom: 0.375rem; font-size: 0.875rem; font-weight: 700; color: var(--field-blue); }
.consent-choice {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  min-height: max(44px, 2.75rem);
  padding: 0.625rem 0.75rem;
  border: 0.0625rem solid var(--pn-label);
  background: var(--color-white);
  color: var(--pn-ink);
  cursor: pointer;
}
.consent-choice:has(:checked) { background: var(--field-blue); border-color: var(--field-blue); color: var(--on-blue); color-scheme: dark; }
.consent-choice:has(:disabled) { cursor: default; }
.consent-choice:has(:focus-visible) { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }
.consent-choice input { flex: none; width: 1.125rem; height: 1.125rem; margin-top: 0.15rem; font-size: 1rem; accent-color: var(--field-yellow); }
.consent-choice small { display: block; margin-top: 0.125rem; font-size: 0.875rem; }
.consent-status, .consent-feedback { font-size: 0.9375rem; }
.consent-status { min-block-size: 1.5em; }
.consent-outcome { display: inline-block; }
.consent-feedback { border-inline-start: 0.1875rem solid var(--pn-ink); padding-inline-start: 0.75rem; }
.passport-state .key:disabled, .consent .key:disabled { cursor: wait; }
.passport-state .key, .consent .key { max-width: 100%; line-height: 1.2; text-align: center; }
@media (min-width: 58rem) {
  .passport-layout { grid-template-columns: minmax(0, 5fr) minmax(0, 3fr); }
}
</style>

<style>
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-private-passport .passport-tools-ready {
    animation: mwm-passport-tools-in 200ms ease-out backwards;
  }
  html[data-motion='running'] .mwm-private-passport :is(.consent-outcome, .consent-feedback) {
    animation: mwm-consent-in 220ms var(--ease-out, ease-out) backwards;
  }
}
html:not([data-motion='running']) .mwm-private-passport .key { transition: none; }
html:not([data-motion='running']) .mwm-private-passport .key:is(:active, .is-down) { transform: none; }
@media (prefers-reduced-motion: reduce) {
  .mwm-private-passport .key:is(:active, .is-down) { transform: none; }
}
@keyframes mwm-passport-tools-in { from { opacity: 0; } }
@keyframes mwm-consent-in { from { opacity: 0; transform: translateY(0.3rem); } }
</style>
