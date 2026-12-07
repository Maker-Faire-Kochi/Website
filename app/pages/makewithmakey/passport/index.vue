<script setup lang="ts">
import MakerPassportBook from '~/modules/mwm/components/MakerPassportBook.vue'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import PassportShareCard from '~/modules/mwm/components/PassportShareCard.vue'
import { errorList } from '~/modules/mwm/composables/errors'
import { REGISTER_LINK, useMwmAccount } from '~/modules/mwm/composables/useMwmAccount'

definePageMeta({ layout: 'form' })
useSeoMeta({ title: 'Your maker passport · Make with Makey', robots: 'noindex' })
if (import.meta.server) useResponseHeader('Cache-Control').value = 'private, no-store'

const { account, enabled, busy, errors, refresh } = useMwmAccount()
const participant = computed(() => account.value?.participant)
const listing = ref(false)
const mapCount = ref(false)
const feature = ref(false)
const savingConsent = ref(false)
const consentErrors = ref<string[]>([])
const consentSaved = ref(false)
watch(participant, (maker) => {
  listing.value = maker?.under18 === 0 && maker.public_listing_consent === 1
  mapCount.value = maker?.map_count_consent === 1
  feature.value = maker?.feature_consent === 1
}, { immediate: true })

async function saveConsent() {
  if (savingConsent.value || !participant.value) return
  savingConsent.value = true
  consentSaved.value = false
  consentErrors.value = []
  try {
    await $fetch('/api/mwm/consent', { method: 'POST', body: {
      public_listing_consent: listing.value, map_count_consent: mapCount.value, feature_consent: feature.value,
    } })
    consentSaved.value = await refresh()
  } catch (error) {
    consentErrors.value = errorList(error, 'Could not save your consent settings. Try again.')
  } finally {
    savingConsent.value = false
  }
}

const stampedWeeks = computed(() => account.value?.passport?.stamps.map(({ week }) => week) ?? [])
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Your maker passport</h1></div>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Your passport details">
      <div class="wrap">
        <ClientOnly>
          <div v-if="errors.length" role="alert">
            <p v-for="error in errors" :key="error">{{ error }}</p>
            <button class="key key-red" type="button" :disabled="busy" @click="refresh">Refresh</button>
          </div>
          <p v-else-if="busy" class="copy" role="status">Checking your account…</p>
          <p v-else-if="!enabled" class="copy">Registration opens soon.</p>
          <div v-else-if="!account?.registered" class="sheet-actions">
            <NuxtLink :to="REGISTER_LINK" class="key key-red">{{ account ? 'Register for the sprint' : 'Sign in to open your passport' }}</NuxtLink>
          </div>
          <template v-else>
            <div class="sheet-columns">
              <MakerPassportBook :name="account.participant.name" :handle="account.participant.handle"
                :passport-number="account.participant.passport_number" :stamps="account.passport.stamps" :milestone="account.passport.milestone"
                :finisher="account.passport.finisher" :hello-maker="account.passport.helloMaker" :states="account.passport.states"
                :disqualified="account.passport.disqualified" />
              <PassportShareCard v-if="!account.disqualified" :name="account.participant.name" :handle="account.participant.handle"
                :passport-number="account.participant.passport_number" :stamped-weeks="stampedWeeks"
                :sticker-weeks="account.passport.stickerWeeks" :milestone="account.passport.milestone" />
            </div>
            <div class="sheet-columns">
              <section v-if="account.rewards.rewards.length" class="sheet-ruled">
                <div class="hbox"><h2 class="display-2">Rewards</h2></div>
                <ul>
                  <li v-for="reward in account.rewards.rewards" :key="'week' in reward ? reward.week : reward.reward">
                    {{ 'week' in reward ? `Week ${reward.week} sticker` : reward.reward }}
                  </li>
                </ul>
              </section>
              <section class="sheet-ruled">
                <div class="hbox"><h2 class="display-2">Your consent</h2></div>
                <form class="consent" @change="consentSaved = false" @submit.prevent="saveConsent">
                  <label><input v-model="listing" type="checkbox" :disabled="savingConsent || account.participant.under18 === 1" /> List my passport and eligible builds publicly, and include me in the district map count</label>
                  <p v-if="account.participant.under18 === 1">Public listing is unavailable to under-18s.</p>
                  <label><input v-model="mapCount" type="checkbox" :disabled="savingConsent" /> Include me in the anonymous count for my district</label>
                  <label><input v-model="feature" type="checkbox" :disabled="savingConsent" /> Allow Maker Faire Kochi to feature my participation</label>
                  <div v-if="consentErrors.length" role="alert"><p v-for="error in consentErrors" :key="error">{{ error }}</p></div>
                  <p v-if="consentSaved" role="status">Consent settings saved.</p>
                  <button class="key key-red" type="submit" :disabled="savingConsent">Save consent settings</button>
                </form>
              </section>
            </div>
          </template>
          <template #fallback><p class="copy" role="status">Checking your account…</p></template>
        </ClientOnly>
      </div>
    </section>
  </div>
</template>

<style scoped>
.consent { display: grid; justify-items: start; gap: 0.5rem; }
</style>
