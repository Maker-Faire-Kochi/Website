<script setup lang="ts">
import type { publicPassport } from '~~/shared/mwm/publish'
import MakerPassportBook from '~/modules/mwm/components/MakerPassportBook.vue'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { REGISTER_LINK } from '~/modules/mwm/composables/useMwmAccount'

definePageMeta({ layout: 'form', key: route => route.path })

const handle = encodeURIComponent(String(useRoute().params.handle))
const cacheControl = import.meta.server ? useResponseHeader('Cache-Control') : undefined
if (cacheControl) cacheControl.value = 'private, no-store'
const { data: passport, error, status, refresh } = await useFetch<NonNullable<ReturnType<typeof publicPassport>>>(`/api/mwm/passport/${handle}`, {
  lazy: true,
  credentials: 'omit',
  onResponse({ response }) {
    if (cacheControl && response.ok) cacheControl.value = response.headers.get('Cache-Control') ?? 'private, no-store'
  },
})
const loading = computed(() => status.value === 'pending' || status.value === 'idle')
const notFound = computed(() => !error.value || error.value.statusCode === 404)
if (import.meta.server && !passport.value) {
  setResponseStatus(error.value?.statusCode ?? 404, notFound.value ? 'Passport not found' : 'Passport unavailable')
}

const title = computed(() => passport.value ? `${passport.value.name} · Maker passport` : undefined)
const description = computed(() => passport.value
  ? `@${passport.value.handle} · ${passport.value.city} · ${passport.value.milestone} of 4 challenge builds published`
  : undefined)
useSiteSeo(title, description)
useBreadcrumbs(() => [{ name: 'Make with Makey', path: '/makewithmakey' }, { name: passport.value ? `${passport.value.name}’s passport` : 'Maker passport', path: `/makewithmakey/passport/${handle}` }])
const book = computed(() => {
  if (!passport.value) return {}
  const { name, handle, passport_number, city, district, stamps, stickerWeeks, milestone, finisher, helloMaker } = passport.value
  return {
    name, handle, passportNumber: passport_number, stamps, stickerWeeks, milestone, finisher, helloMaker,
    location: city === district ? city : `${city} · ${district}`,
  }
})

// Share: the system sheet where there is one, else copy the link.
const shareNote = ref('')
async function share() {
  const url = location.href
  try {
    if (navigator.share) await navigator.share({ title: title.value, url })
    else {
      await navigator.clipboard.writeText(url)
      shareNote.value = 'Link copied'
    }
  }
  catch (e) {
    if ((e as Error).name !== 'AbortError') shareNote.value = 'Couldn’t share. Copy the address from your browser.'
  }
}
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Maker passport</h1></div>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Published passport">
      <div class="wrap">
        <template v-if="passport || loading">
          <div v-if="passport" class="passport-bar">
            <p class="passport-lede">
              <strong>{{ passport.milestone }} of 4</strong> challenge builds published
              <span aria-hidden="true">·</span> {{ passport.stamps.length }} {{ passport.stamps.length === 1 ? 'stamp' : 'stamps' }}
            </p>
            <div class="passport-share">
              <button type="button" class="key" @click="share">Share passport</button>
              <p class="share-note" role="status">{{ shareNote }}</p>
            </div>
          </div>
          <MakerPassportBook v-bind="book" :loading="loading && !passport" published />
          <aside v-if="passport" class="passport-own" aria-labelledby="own-title">
            <h2 id="own-title" class="own-title">Start your own passport</h2>
            <p>Build one challenge a week, get each build accepted and collect a stamp and real swag for it.</p>
            <div class="own-keys">
              <NuxtLink :to="REGISTER_LINK" class="key key-red">Get your passport</NuxtLink>
              <NuxtLink to="/makewithmakey/challenges/0" class="key">See the challenges</NuxtLink>
            </div>
          </aside>
        </template>
        <div v-else class="passport-error">
          <div role="alert">
            <h2 class="display-2">{{ notFound ? 'Passport not found' : 'Passport unavailable' }}</h2>
            <p>{{ notFound ? 'This passport may be private or the link may have changed.' : 'We couldn’t load this passport. Try again.' }}</p>
          </div>
          <div class="own-keys">
            <button type="button" class="key key-red" @click="refresh()">Retry loading passport</button>
            <NuxtLink to="/makewithmakey" class="key">Make with Makey</NuxtLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.mwm-sheet .wrap { max-width: 52rem; }
.mwm-sheet .sheet-title { padding-block: clamp(1.25rem, 3vw, 2.5rem); }
.mwm-sheet .hbox > .display { font-size: min(4rem, 9cqi); }
.passport-error {
  padding: clamp(1rem, 3vw, 2rem);
  border-top: 0.1875rem solid var(--field-blue);
  background: var(--color-white);
  container-type: inline-size;
}
.passport-error .display-2 { color: var(--field-blue); font-size: min(1.625rem, 8cqi); }
.passport-error p { margin-top: 0.625rem; }
.passport-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  margin-bottom: clamp(1rem, 3vw, 1.5rem);
}
.passport-lede { margin: 0; color: var(--pn-ink); }
.passport-lede strong { color: var(--field-blue); }
.passport-share { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; }
.share-note { margin: 0; color: var(--pn-label); font-size: 0.875rem; }
.share-note:empty { display: none; }
.passport-own {
  container-type: inline-size;
  margin-top: clamp(1.5rem, 4vw, 2.5rem);
  padding: clamp(1rem, 3vw, 1.75rem);
  border-top: 0.1875rem solid var(--field-blue);
  background: var(--color-white);
}
.own-title { color: var(--field-blue); font: 400 min(1.625rem, 8cqi) / var(--lh-display) var(--font-panel); }
.passport-own p { max-width: 40rem; margin-top: 0.5rem; }
.own-keys { display: flex; flex-wrap: wrap; gap: 0.625rem; margin-top: 1rem; }
</style>
