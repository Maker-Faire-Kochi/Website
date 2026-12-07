<script setup lang="ts">
import type { publicPassport } from '~~/shared/mwm/publish'
import MakerPassportBook from '~/modules/mwm/components/MakerPassportBook.vue'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'

definePageMeta({ layout: 'form', key: route => route.path })

const handle = encodeURIComponent(String(useRoute().params.handle))
const cacheControl = import.meta.server ? useResponseHeader('Cache-Control') : undefined
if (cacheControl) cacheControl.value = 'private, no-store'
const { data: passport, error } = await useFetch<NonNullable<ReturnType<typeof publicPassport>>>(`/api/mwm/passport/${handle}`, {
  credentials: 'omit',
  onResponse({ response }) {
    if (cacheControl && response.ok) cacheControl.value = response.headers.get('Cache-Control') ?? 'private, no-store'
  },
})
if (!passport.value) throw createError({
  statusCode: error.value?.statusCode ?? 404,
  statusMessage: !error.value || error.value.statusCode === 404 ? 'Passport not found' : 'Passport unavailable',
  fatal: true,
})

const title = computed(() => passport.value ? `${passport.value.name} · Maker passport` : undefined)
const description = computed(() => passport.value
  ? `@${passport.value.handle} · ${passport.value.city} · ${passport.value.milestone} of 4 challenge builds accepted`
  : undefined)
useSeoMeta({ title, description, ogTitle: title, ogDescription: description })

</script>

<template>
  <div v-if="passport" class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Maker passport</h1></div>
        <p class="copy">{{ passport.city }}<template v-if="passport.city !== passport.district"> · {{ passport.district }}</template></p>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Published passport">
      <div class="wrap passport-body">
        <MakerPassportBook :name="passport.name" :handle="passport.handle" :passport-number="passport.passport_number"
          :stamps="passport.stamps" :milestone="passport.milestone" :finisher="passport.finisher" :hello-maker="passport.helloMaker" published />
      </div>
    </section>
  </div>
</template>

<style scoped>
.passport-body { max-width: 46rem; }
</style>
